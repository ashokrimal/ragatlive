import {
  claimAlertDispatch,
  claimDonorAlerts,
  listAlertCandidates,
  listRetryableDonorAlerts,
  markDonorAlert,
} from "@/server/db";
import { bloodComponentWord } from "@/shared/blood-component";
import { isRareBloodGroup } from "@/shared/donor-reputation";
import type { BloodRequest } from "@/shared/types";
import {
  dispatchEmailAlerts,
  type EmailAlertDispatchResult,
} from "@/server/email/alerts";
import { sendWhatsAppTemplate } from "@/features/whatsapp/client";
import { sendTelegramAlert } from "@/features/telegram/alerts";
import { sendDiscordAlert } from "@/features/discord/alerts";
import { isSmsConfigured, sendSms } from "@/server/sms";
import { isVoiceConfigured, sendVoiceCall } from "@/server/voice";

/**
 * Donor alerts.
 *
 * A new live request notifies the donors who can actually help: same district,
 * compatible blood group, available, past the 90-day cooldown. Everything runs
 * through an approved WhatsApp template, because Meta does not allow free-form
 * business-initiated messages. Until a template name, an approved template and
 * the Cloud API credentials are all present, nothing is sent and nothing is
 * recorded — the site says alerts are off instead of pretending they went out.
 *
 * Each donor is alerted at most once per request (unique index on
 * donor_alerts), so webhook retries and double posts cannot spam anyone.
 */

export const ALERT_TEMPLATE_VAR = "WHATSAPP_ALERT_TEMPLATE";
export const ALERT_LANGUAGE_VAR = "WHATSAPP_ALERT_TEMPLATE_LANG";
export const ALERT_MAX_VAR = "DONOR_ALERT_MAX";

export const DEFAULT_ALERT_LANGUAGE = "en";
export const DEFAULT_ALERT_MAX = 25;

export interface AlertConfig {
  /** Template name, or null when the deployment has none configured. */
  template: string | null;
  language: string;
  /** True only when a template name and Cloud API credentials are both set. */
  configured: boolean;
  maxPerRequest: number;
}

export function alertConfig(): AlertConfig {
  const template = (process.env[ALERT_TEMPLATE_VAR] ?? "").trim() || null;
  const language =
    (process.env[ALERT_LANGUAGE_VAR] ?? "").trim() || DEFAULT_ALERT_LANGUAGE;
  const hasCredentials = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
  const configuredMax = Number(process.env[ALERT_MAX_VAR] ?? DEFAULT_ALERT_MAX);
  const maxPerRequest =
    Number.isFinite(configuredMax) && configuredMax > 0
      ? Math.min(100, Math.round(configuredMax))
      : DEFAULT_ALERT_MAX;

  return {
    template,
    language,
    configured: Boolean(template) && hasCredentials,
    maxPerRequest,
  };
}

/**
 * The four body parameters the approved template must expect, in order:
 *   {{1}} blood group, {{2}} units, {{3}} hospital + city, {{4}} live link
 * Keep the template body in sync with this list when you create it in Meta.
 */
export function buildAlertParams(
  request: BloodRequest,
  origin: string,
): string[] {
  const rawUnits = `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""}`;
  const units =
    request.component && request.component !== "WHOLE_BLOOD"
      ? `${rawUnits} of ${bloodComponentWord(request.component)}`
      : rawUnits;
  return [
    request.bloodGroup,
    units,
    `${request.hospitalName}, ${request.city}`,
    `${origin}/r/${request.shortCode}`,
  ];
}

function smsAlertText(
  request: {
    bloodGroup: string;
    component?: string | null;
    unitsNeeded: number;
    hospitalName: string;
    city: string;
    shortCode: string;
  },
  origin: string,
): string {
  const what =
    request.component === "PLATELETS" || request.component === "PLASMA"
      ? bloodComponentWord(request.component)
      : "blood";
  const units = `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""}`;
  return `RagatLive: ${request.bloodGroup} ${what} needed (${units}) at ${request.hospitalName}, ${request.city}. Live status: ${origin}/r/${request.shortCode}`;
}

export interface AlertDispatchResult {
  /** True when the WhatsApp template and credentials are both present. */
  configured: boolean;
  matched: number;
  /** WhatsApp sends. */
  sent: number;
  failed: number;
  /** Telegram sends; a bot needs no approved template. */
  telegramSent: number;
  telegramFailed: number;
  /** Discord sends; a bot needs no approved template. */
  discordSent: number;
  discordFailed: number;
  /** SMS fallback sends when WhatsApp/Telegram primary delivery fails. */
  smsFallbackSent: number;
  /** Why nothing was sent, when that is the case. */
  skipped?: "not-configured" | "not-active" | "no-donors" | "duplicate";
  email?: EmailAlertDispatchResult;
  /** True when this trigger was a replay of an already-handled alert dispatch. */
  idempotent?: boolean;
  deduped?: boolean;
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;
  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (index < items.length) {
        const current = items[index++];
        results.push(await worker(current));
      }
    },
  );
  await Promise.all(runners);
  return results;
}

/**
 * Notify matching donors for a freshly posted request. Never throws: a failed
 * alert must not fail the emergency post itself.
 */
export async function dispatchDonorAlerts(
  request: BloodRequest,
  origin: string,
  options: { widen?: boolean; idempotencyKey?: string | null; idempotency_key?: string | null; key?: string | null } | string = {},
): Promise<AlertDispatchResult> {
  const resolvedOptions =
    typeof options === "string" ? { idempotencyKey: options } : (options ?? {});
  const widen = resolvedOptions.widen;
  const rawKey =
    resolvedOptions.idempotencyKey ??
    resolvedOptions.idempotency_key ??
    resolvedOptions.key ??
    null;
  const idempotencyKey =
    typeof rawKey === "string" ? rawKey.trim().slice(0, 64) || null : null;

  if (idempotencyKey) {
    const claimed = await claimAlertDispatch(idempotencyKey);
    if (!claimed) {
      console.info(
        `[ragatlive] donor alert dispatch deduped: ${idempotencyKey}`,
      );
      return {
        configured: false,
        matched: 0,
        sent: 0,
        failed: 0,
        telegramSent: 0,
        telegramFailed: 0,
        discordSent: 0,
        discordFailed: 0,
        smsFallbackSent: 0,
        email: {
          configured: false,
          matched: 0,
          sent: 0,
          failed: 0,
          skipped: "duplicate",
        },
        idempotent: true,
        deduped: true,
        skipped: "duplicate",
      };
    }
  }

  // Widened escalation alerts only go to donors who were not reached before;
  // email alerts are already sent once per matching donor at posting time.
  const emailPromise = widen
    ? Promise.resolve({
        configured: false,
        matched: 0,
        sent: 0,
        failed: 0,
        skipped: "not-configured" as const,
      })
    : dispatchEmailAlerts(request, origin);
  const config = alertConfig();
  const whatsappReady = Boolean(config.template) && config.configured;

  if (request.status !== "ACTIVE") {
    return {
      configured: config.configured,
      matched: 0,
      sent: 0,
      failed: 0,
      telegramSent: 0,
      telegramFailed: 0,
      discordSent: 0,
      discordFailed: 0,
      smsFallbackSent: 0,
      skipped: "not-active",
      email: await emailPromise,
    };
  }

  try {
    // Rare blood groups broadcast to every compatible donor in the district,
    // not just the first configured batch, so a rare request reaches the whole
    // local donor pool (subject to each donor's opt-in and consent).
    const alertLimit = isRareBloodGroup(request.bloodGroup)
      ? 1000
      : config.maxPerRequest;
    const candidates = await listAlertCandidates(request, alertLimit, {
      widen: widen,
    });

    // Telegram has no approved-template requirement, so a Telegram donor is
    // alerted even when the WhatsApp side is not configured. The reverse also
    // holds: a Telegram outage never holds back the WhatsApp alerts.
    const eligible = candidates.filter(
      (candidate) =>
        candidate.channel === "TELEGRAM" ||
        candidate.channel === "DISCORD" ||
        whatsappReady,
    );

    if (eligible.length === 0) {
      return {
        configured: config.configured,
        matched: candidates.length,
        sent: 0,
        failed: 0,
        telegramSent: 0,
        telegramFailed: 0,
        discordSent: 0,
        discordFailed: 0,
        smsFallbackSent: 0,
        skipped: whatsappReady ? "no-donors" : "not-configured",
        email: await emailPromise,
      };
    }

    // Claim first, then send: a claimed donor is never alerted twice.
    const claimed = new Set(
      (await claimDonorAlerts(
        request.id,
        eligible.map((candidate) => ({
          phone: candidate.phone,
          channel: candidate.channel,
        })),
      )).map((item) => `${item.phone}:${item.channel}`),
    );
    const targets = eligible.filter((candidate) =>
      claimed.has(`${candidate.phone}:${candidate.channel}`),
    );
    if (targets.length === 0 && eligible.length > 0) {
      console.info(
        `[ragatlive] donor alert dispatch deduped: all ${eligible.length} donors already alerted`,
      );
    }
    const params = buildAlertParams(request, origin);

    let sent = 0;
    let failed = 0;
    let telegramSent = 0;
    let telegramFailed = 0;
    let discordSent = 0;
    let discordFailed = 0;
    let smsFallbackSent = 0;

    await mapLimit(targets, 5, async (candidate) => {
      if (candidate.channel === "TELEGRAM") {
        const ok = await sendTelegramAlert(candidate.waId, request, origin).catch(
          () => false,
        );
        if (ok) telegramSent += 1;
        else telegramFailed += 1;

        await markDonorAlert(
          request.id,
          candidate.phone,
          ok,
          ok ? undefined : "Telegram did not accept the alert",
          null,
          "TELEGRAM",
        ).catch((caught) =>
          console.error(
            "[ragatlive] could not record donor alert",
            (caught as Error).message,
          ),
        );
        return;
      }

      if (candidate.channel === "VOICE") {
        const twimlUrl = `${origin}/api/voice/ivr?code=${encodeURIComponent(request.shortCode)}&phone=${encodeURIComponent(candidate.phone)}`;
        const voice = await sendVoiceCall(candidate.phone, twimlUrl).catch(
          (caught) => ({ ok: false, error: (caught as Error).message }),
        );
        const ok = voice.ok;
        await markDonorAlert(
          request.id,
          candidate.phone,
          ok,
          ok ? undefined : voice.error,
          null,
          "VOICE",
        ).catch(() => undefined);
        if (!ok) failed += 1;
        return;
      }

      if (candidate.channel === "SMS") {
        const sms = await sendSms(
          candidate.phone,
          smsAlertText(request, origin),
        ).catch((caught) => ({ ok: false, error: (caught as Error).message }));
        const ok = sms.ok;
        if (ok) smsFallbackSent += 1;
        else failed += 1;
        await markDonorAlert(
          request.id,
          candidate.phone,
          ok,
          ok ? undefined : sms.error,
          null,
          "SMS",
        ).catch(() => undefined);
        return;
      }

      if (candidate.channel === "DISCORD") {
        const ok = await sendDiscordAlert(
          candidate.discordUserId,
          request,
          origin,
        ).catch(() => false);
        if (ok) discordSent += 1;
        else discordFailed += 1;

        await markDonorAlert(
          request.id,
          candidate.phone,
          ok,
          ok ? undefined : "Discord did not accept the alert",
          null,
          "DISCORD",
        ).catch((caught) =>
          console.error(
            "[ragatlive] could not record donor alert",
            (caught as Error).message,
          ),
        );
        return;
      }

      const to = candidate.waId ?? candidate.phone;
      let ok = false;
      let error: string | undefined;
      let messageId: string | null = null;
      // Retry transient Meta rejections with exponential backoff before giving up.
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        if (attempt > 0) {
          await new Promise((resolve) =>
            setTimeout(resolve, 200 * Math.pow(3, attempt - 1)),
          );
        }
        try {
          const result = await sendWhatsAppTemplate(
            to,
            config.template as string,
            config.language,
            params,
          );
          ok = result.ok;
          messageId = result.messageId;
          if (!ok) error = "WhatsApp Cloud API rejected the message";
        } catch (caught) {
          ok = false;
          error = (caught as Error).message;
        }
      }

      const whatsappOk = ok;

      // Fallback channel: when the primary WhatsApp delivery fails after all
      // retries, try an SMS so the donor still hears about the request.
      if (!ok && isSmsConfigured()) {
        const sms = await sendSms(
          candidate.phone,
          smsAlertText(request, origin),
        ).catch((caught) => ({
          ok: false,
          error: (caught as Error).message,
        }));
        if (sms.ok) {
          smsFallbackSent += 1;
          ok = true;
          error = undefined;
        } else if (!error) {
          error = sms.error;
        }
      }

      if (whatsappOk) sent += 1;
      if (!ok) failed += 1;

      // The message id is what lets Meta's status callback find this alert
      // later, so "delivered" and "failed" can be recorded against the donor.
      await markDonorAlert(
        request.id,
        candidate.phone,
        ok,
        error,
        messageId,
        "WHATSAPP",
      ).catch((caught) =>
        console.error(
          "[ragatlive] could not record donor alert",
          (caught as Error).message,
        ),
      );
    });

    console.info(
      `[ragatlive] donor alerts for ${request.shortCode}: ${sent} WhatsApp, ${telegramSent} Telegram, ${discordSent} Discord, ${failed + telegramFailed + discordFailed} failed, ${candidates.length} matched`,
    );

    return {
      configured: config.configured,
      matched: candidates.length,
      sent,
      failed,
      telegramSent,
      telegramFailed,
      discordSent,
      discordFailed,
      smsFallbackSent,
      email: await emailPromise,
    };
  } catch (error) {
    console.error(
      "[ragatlive] donor alert dispatch failed",
      (error as Error).message,
    );
    return {
      configured: config.configured,
      matched: 0,
      sent: 0,
      failed: 0,
      telegramSent: 0,
      telegramFailed: 0,
      discordSent: 0,
      discordFailed: 0,
      smsFallbackSent: 0,
      email: await emailPromise,
    };
  }
}

/**
 * Retry donor alerts that failed for still-active requests. Safe to run from a
 * cron job; each donor is re-sent at most once per call and the alert row is
 * updated with the new outcome.
 */
export async function retryFailedDonorAlerts(): Promise<{
  attempted: number;
  sent: number;
  failed: number;
}> {
  const config = alertConfig();
  const whatsappReady = Boolean(config.template) && config.configured;

  const origin =
    (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "") ||
    "http://localhost:3000";
  const retryable = await listRetryableDonorAlerts(50);
  let sent = 0;
  let failed = 0;

  for (const item of retryable) {
    // Each alert is retried on the transport that carried it; a Telegram row
    // must never be sent through the WhatsApp template.
    if (item.channel === "TELEGRAM") {
      const ok = await sendTelegramAlert(
        item.waId,
        {
          bloodGroup: item.bloodGroup,
          component: item.component,
          unitsNeeded: item.unitsNeeded,
          hospitalName: item.hospitalName,
          city: item.city,
          district: item.district,
          shortCode: item.shortCode,
        },
        origin,
      ).catch(() => false);
      if (ok) sent += 1;
      else failed += 1;
      await markDonorAlert(
        item.requestId,
        item.phone,
        ok,
        ok ? undefined : "Telegram did not accept the alert",
        null,
        "TELEGRAM",
        true,
      ).catch(() => undefined);
      continue;
    }

    if (item.channel === "SMS") {
      const sms = await sendSms(
        item.phone,
        smsAlertText(item, origin),
      ).catch((caught) => ({ ok: false, error: (caught as Error).message }));
      const ok = sms.ok;
      if (ok) sent += 1;
      else failed += 1;
      await markDonorAlert(item.requestId, item.phone, ok, ok ? undefined : sms.error, null, "SMS", true).catch(() => undefined);
      continue;
    }

    if (item.channel === "DISCORD") {
      const ok = await sendDiscordAlert(
        item.discordUserId,
        {
          bloodGroup: item.bloodGroup,
          component: item.component,
          unitsNeeded: item.unitsNeeded,
          hospitalName: item.hospitalName,
          city: item.city,
          district: item.district,
          shortCode: item.shortCode,
        },
        origin,
      ).catch(() => false);
      if (ok) sent += 1;
      else failed += 1;
      await markDonorAlert(
        item.requestId,
        item.phone,
        ok,
        ok ? undefined : "Discord did not accept the alert",
        null,
        "DISCORD",
        true,
      ).catch(() => undefined);
      continue;
    }

    if (!whatsappReady) continue;

    const to = item.waId ?? item.phone;
    const params = buildAlertParams(
      {
        bloodGroup: item.bloodGroup as BloodRequest["bloodGroup"],
        component: item.component as BloodRequest["component"],
        unitsNeeded: item.unitsNeeded,
        hospitalName: item.hospitalName,
        city: item.city,
        shortCode: item.shortCode,
      } as unknown as BloodRequest,
      origin,
    );
    let ok = false;
    let error: string | undefined;
    let messageId: string | null = null;
    try {
      const result = await sendWhatsAppTemplate(
        to,
        config.template as string,
        config.language,
        params,
      );
      ok = result.ok;
      messageId = result.messageId;
      if (!ok) error = "WhatsApp Cloud API rejected the message";
    } catch (caught) {
      ok = false;
      error = (caught as Error).message;
    }
    if (!ok && isSmsConfigured()) {
      const sms = await sendSms(
        item.phone,
        smsAlertText(item, origin),
      ).catch((caught) => ({ ok: false, error: (caught as Error).message }));
      if (sms.ok) {
        ok = true;
        error = undefined;
      }
    }
    if (ok) sent += 1;
    else failed += 1;
    await markDonorAlert(
      item.requestId,
      item.phone,
      ok,
      error,
      messageId,
      "WHATSAPP",
      true,
    ).catch(() => undefined);
  }

  return { attempted: retryable.length, sent, failed };
}
