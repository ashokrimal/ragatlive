import {
  claimDonorAlerts,
  listAlertCandidates,
  markDonorAlert,
} from "./db";
import type { BloodRequest } from "./types";
import { sendWhatsAppTemplate } from "./whatsapp/client";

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
  const units = `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""}`;
  return [
    request.bloodGroup,
    units,
    `${request.hospitalName}, ${request.city}`,
    `${origin}/r/${request.shortCode}`,
  ];
}

export interface AlertDispatchResult {
  configured: boolean;
  matched: number;
  sent: number;
  failed: number;
  /** Why nothing was sent, when that is the case. */
  skipped?: "not-configured" | "not-active" | "no-donors";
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
): Promise<AlertDispatchResult> {
  const config = alertConfig();

  if (!config.configured || !config.template) {
    return {
      configured: false,
      matched: 0,
      sent: 0,
      failed: 0,
      skipped: "not-configured",
    };
  }

  if (request.status !== "ACTIVE") {
    return {
      configured: true,
      matched: 0,
      sent: 0,
      failed: 0,
      skipped: "not-active",
    };
  }

  try {
    const candidates = await listAlertCandidates(
      request,
      config.maxPerRequest,
    );
    if (candidates.length === 0) {
      return {
        configured: true,
        matched: 0,
        sent: 0,
        failed: 0,
        skipped: "no-donors",
      };
    }

    // Claim first, then send: a claimed donor is never alerted twice.
    const claimed = new Set(
      await claimDonorAlerts(
        request.id,
        candidates.map((candidate) => candidate.phone),
      ),
    );
    const targets = candidates.filter((candidate) => claimed.has(candidate.phone));
    const params = buildAlertParams(request, origin);

    let sent = 0;
    let failed = 0;

    await mapLimit(targets, 5, async (candidate) => {
      const to = candidate.waId ?? candidate.phone;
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

      if (ok) sent += 1;
      else failed += 1;

      // The message id is what lets Meta's status callback find this alert
      // later, so "delivered" and "failed" can be recorded against the donor.
      await markDonorAlert(request.id, candidate.phone, ok, error, messageId).catch(
        (caught) =>
          console.error(
            "[ragatlive] could not record donor alert",
            (caught as Error).message,
          ),
      );
    });

    console.info(
      `[ragatlive] donor alerts for ${request.shortCode}: ${sent} sent, ${failed} failed, ${candidates.length} matched`,
    );

    return {
      configured: true,
      matched: candidates.length,
      sent,
      failed,
    };
  } catch (error) {
    console.error(
      "[ragatlive] donor alert dispatch failed",
      (error as Error).message,
    );
    return { configured: true, matched: 0, sent: 0, failed: 0 };
  }
}
