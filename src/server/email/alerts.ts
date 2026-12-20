import {
  claimDonorEmailAlerts,
  listEmailAlertCandidates,
  markDonorEmailAlert,
} from "@/server/db";
import type { BloodRequest, Urgency } from "@/shared/types";
import { escapeHtml, isSafeHttpUrl } from "@/shared/utils";
import { emailAlertConfig, sendTransactionalEmail } from "./client";
import { signEmailOptOutToken } from "./unsubscribe-token";

export const HIGH_URGENCY_LEVELS: ReadonlySet<Urgency> = new Set([
  "CRITICAL",
  "URGENT",
]);

export function isHighUrgency(urgency: Urgency): boolean {
  return HIGH_URGENCY_LEVELS.has(urgency);
}

export interface EmailAlertDispatchResult {
  configured: boolean;
  matched: number;
  sent: number;
  failed: number;
  skipped?:
    | "not-configured"
    | "not-active"
    | "low-urgency"
    | "no-donors"
    | "duplicate";
}

function safeOrigin(origin: string): string {
  const cleaned = origin.replace(/\/$/, "");
  return isSafeHttpUrl(cleaned) ? cleaned : "http://localhost:3000";
}

export function buildEmailAlertContent(
  request: BloodRequest,
  origin: string,
  unsubscribeUrl: string,
): { subject: string; html: string; text: string } {
  const base = safeOrigin(origin);
  const requestUrl = `${base}/r/${encodeURIComponent(request.shortCode)}`;
  const safeUnsubscribe = isSafeHttpUrl(unsubscribeUrl)
    ? unsubscribeUrl
    : `${base}/donor`;

  const urgencyLabel =
    request.urgency === "CRITICAL" ? "CRITICAL" : "URGENT";
  const unitsText = `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""}`;

  const subject = `[${urgencyLabel}] ${request.bloodGroup} blood needed at ${request.hospitalName}, ${request.city}`;

  const safeUrgency = escapeHtml(urgencyLabel);
  const safeGroup = escapeHtml(request.bloodGroup);
  const safeUnits = escapeHtml(unitsText);
  const safeHospital = escapeHtml(request.hospitalName);
  const safeCity = escapeHtml(request.city);
  const safeDistrict = escapeHtml(request.district);
  const safeCode = escapeHtml(request.shortCode);
  const safeNotes = request.notes ? escapeHtml(request.notes) : null;
  const safeRequestUrl = escapeHtml(requestUrl);
  const safeUnsubscribeHref = escapeHtml(safeUnsubscribe);
  const bannerBg = request.urgency === "CRITICAL" ? "#c91832" : "#9a5504";

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#faf8f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#171113;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e6dcde;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:${bannerBg};padding:18px 24px;color:#ffffff;">
                <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">
                  RagatLive · ${safeUrgency} Blood Request · ${safeCode}
                </p>
                <h1 style="margin:8px 0 0;font-size:22px;line-height:1.25;font-weight:800;">
                  ${safeGroup} blood needed (${safeUnits})
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <p style="margin:0 0 12px;font-size:15px;line-height:1.5;color:#171113;">
                  A high-urgency blood request matching your blood group in <strong>${safeDistrict}</strong> was just posted:
                </p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#faf8f7;border:1px solid #e6dcde;border-radius:12px;padding:14px 16px;">
                  <tr>
                    <td style="font-size:14px;line-height:1.6;color:#171113;">
                      <strong>Hospital:</strong> ${safeHospital}<br/>
                      <strong>Location:</strong> ${safeCity}, ${safeDistrict}<br/>
                      <strong>Blood group:</strong> ${safeGroup} (${safeUnits})
                      ${safeNotes ? `<br/><strong>Notes:</strong> ${safeNotes}` : ""}
                    </td>
                  </tr>
                </table>
                <p style="margin:20px 0 0;">
                  <a href="${safeRequestUrl}" style="display:inline-block;background-color:#c91832;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:12px 20px;border-radius:10px;">
                    View live status &amp; contact family
                  </a>
                </p>
                <p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#5e5054;">
                  Please check the live link before heading out — if the request is already marked Fulfilled, no further calls are needed.
                </p>
              </td>
            </tr>
            <tr>
              <td style="border-top:1px solid #e6dcde;background-color:#faf8f7;padding:14px 24px;font-size:12px;line-height:1.5;color:#5e5054;">
                You received this alert because you opted into high-urgency email notifications on RagatLive.
                <a href="${safeUnsubscribeHref}" style="color:#9e1025;font-weight:600;">Opt out of email alerts</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `RagatLive ${urgencyLabel} Blood Request (${request.shortCode})`,
    "",
    `${request.bloodGroup} blood needed (${unitsText}) in ${request.district}`,
    `Hospital: ${request.hospitalName}`,
    `Location: ${request.city}, ${request.district}`,
    ...(request.notes ? [`Notes: ${request.notes}`] : []),
    "",
    `View live status & contact family: ${requestUrl}`,
    "",
    `Opt out of high-urgency email alerts: ${safeUnsubscribe}`,
  ].join("\n");

  return { subject, html, text };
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
 * Notify opted-in email donors for high-urgency (CRITICAL / URGENT) requests.
 * Never throws so an email failure never blocks posting a blood request.
 */
export async function dispatchEmailAlerts(
  request: BloodRequest,
  origin: string,
): Promise<EmailAlertDispatchResult> {
  const config = emailAlertConfig();
  if (!config.configured) {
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

  if (!isHighUrgency(request.urgency)) {
    return {
      configured: true,
      matched: 0,
      sent: 0,
      failed: 0,
      skipped: "low-urgency",
    };
  }

  try {
    const candidates = await listEmailAlertCandidates(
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

    const claimed = new Set(
      await claimDonorEmailAlerts(
        request.id,
        candidates.map((c) => ({ phone: c.phone, email: c.email })),
      ),
    );
    const targets = candidates.filter((c) => claimed.has(c.email));

    const base = safeOrigin(origin);
    let sent = 0;
    let failed = 0;

    await mapLimit(targets, 5, async (candidate) => {
      const token = signEmailOptOutToken(candidate.phone, candidate.email);
      const unsubscribeUrl = `${base}/donor/unsubscribe?token=${encodeURIComponent(token)}`;
      const { subject, html, text } = buildEmailAlertContent(
        request,
        base,
        unsubscribeUrl,
      );

      let ok = false;
      let error: string | undefined;
      let messageId: string | null = null;

      for (let attempt = 0; attempt < 2 && !ok; attempt++) {
        if (attempt > 0) {
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        const res = await sendTransactionalEmail({
          to: candidate.email,
          subject,
          html,
          text,
          unsubscribeUrl,
        });
        ok = res.ok;
        messageId = res.messageId;
        if (!ok) error = res.error ?? "Email send failed";
      }

      if (ok) sent += 1;
      else failed += 1;

      await markDonorEmailAlert(
        request.id,
        candidate.email,
        ok,
        error,
        messageId,
      ).catch((caught) =>
        console.error(
          "[ragatlive] could not record donor email alert",
          (caught as Error).message,
        ),
      );
    });

    console.info(
      `[ragatlive] email alerts for ${request.shortCode}: ${sent} sent, ${failed} failed, ${candidates.length} matched`,
    );

    return {
      configured: true,
      matched: candidates.length,
      sent,
      failed,
    };
  } catch (error) {
    console.error(
      "[ragatlive] donor email alert dispatch failed",
      (error as Error).message,
    );
    return { configured: true, matched: 0, sent: 0, failed: 0 };
  }
}
