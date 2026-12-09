import { timingSafeEqual } from "node:crypto";

/**
 * Cron route authorization.
 *
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. These routes can
 * expire live requests, hide contact numbers and fan out donor messages, so an
 * unconfigured secret fails closed with 503 instead of trusting every caller.
 * The comparison is constant-time so a wrong secret cannot be guessed by
 * measuring the response.
 */

export type CronAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

export function bearerMatches(
  header: string | null | undefined,
  secret: string | null | undefined,
): boolean {
  const expected = secret?.trim();
  if (!expected || !header) return false;

  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;

  const given = Buffer.from(header.slice(prefix.length).trim(), "utf8");
  const wanted = Buffer.from(expected, "utf8");
  if (given.length !== wanted.length) return false;

  return timingSafeEqual(given, wanted);
}

export function checkCronAuth(
  request: Request,
  env: { CRON_SECRET?: string | undefined } = {
    CRON_SECRET: process.env.CRON_SECRET,
  },
): CronAuthResult {
  const secret = env.CRON_SECRET?.trim();
  if (!secret) {
    return {
      ok: false,
      status: 503,
      error:
        "Cron is not configured. Set CRON_SECRET before calling this endpoint.",
    };
  }

  if (!bearerMatches(request.headers.get("authorization"), secret)) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  return { ok: true };
}
