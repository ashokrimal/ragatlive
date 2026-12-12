import { NextResponse } from "next/server";
import { Redis } from "@upstash/redis";

/**
 * Fixed-window rate limiting on Upstash Redis (the Vercel Marketplace
 * integration sets UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN).
 *
 * Spam protection is the blueprint's Phase 4 item, and it has to work across
 * every serverless instance — a per-process Map cannot. When the Upstash
 * variables are absent (local dev, tests) or the REST call fails, this falls
 * back to an in-memory window so requests are never blocked by an outage.
 */

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  backend: "redis" | "memory";
}

type MemoryEntry = { count: number; resetAt: number };

type RateLimitState = {
  redis?: Redis | null;
  redisWarned?: boolean;
  memory?: Map<string, MemoryEntry>;
};

const state: RateLimitState = ((
  globalThis as unknown as { __ragatLiveRateLimit?: RateLimitState }
).__ragatLiveRateLimit ??= {});

function redisConfig(): { url: string; token: string } | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ??
    process.env.KV_REST_API_URL ??
    ""
  ).trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    process.env.KV_REST_API_TOKEN ??
    ""
  ).trim();
  return url && token ? { url, token } : null;
}

function getRedis(): Redis | null {
  if (state.redis !== undefined) return state.redis;
  const config = redisConfig();
  state.redis = config
    ? new Redis({ url: config.url, token: config.token, retry: { retries: 1 } })
    : null;
  return state.redis;
}

/** Test/ops helper: drop the cached client so new env vars are picked up. */
export function resetRateLimitClient(): void {
  state.redis = undefined;
  state.memory?.clear();
}

function memory(): Map<string, MemoryEntry> {
  state.memory ??= new Map();
  return state.memory;
}

function finish(
  count: number,
  options: RateLimitOptions,
  windowStart: number,
  backend: RateLimitResult["backend"],
): RateLimitResult {
  const now = Date.now();
  const resetAt = windowStart + options.windowMs;
  return {
    allowed: count <= options.limit,
    limit: options.limit,
    remaining: Math.max(0, options.limit - count),
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
    backend,
  };
}

function memoryLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const store = memory();
  const now = Date.now();
  const windowStart = Math.floor(now / options.windowMs) * options.windowMs;

  if (store.size > 5_000) {
    for (const [entryKey, entry] of store) {
      if (entry.resetAt <= now) store.delete(entryKey);
    }
  }

  const current = store.get(key);
  const entry =
    current && current.resetAt > now
      ? current
      : { count: 0, resetAt: windowStart + options.windowMs };
  entry.count += 1;
  store.set(key, entry);

  return {
    allowed: entry.count <= options.limit,
    limit: options.limit,
    remaining: Math.max(0, options.limit - entry.count),
    retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    backend: "memory",
  };
}

export async function rateLimit(
  key: string,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const redis = getRedis();
  const now = Date.now();
  const windowStart = Math.floor(now / options.windowMs) * options.windowMs;

  if (redis) {
    const redisKey = `ratelimit:${key}:${windowStart}`;
    try {
      const [count] = (await redis
        .pipeline()
        .incr(redisKey)
        .pexpire(redisKey, options.windowMs)
        .exec()) as number[];
      return finish(Number(count), options, windowStart, "redis");
    } catch (error) {
      if (!state.redisWarned) {
        state.redisWarned = true;
        console.warn(
          "[ragatlive] Upstash Redis unavailable, using the in-memory limiter",
          error,
        );
      }
    }
  }

  return memoryLimit(key, options);
}

const TRUST_PROXY_VALUES = new Set(["1", "true", "yes"]);

/**
 * True when the address headers come from a proxy we control.
 *
 * Vercel sets and overwrites these headers itself, so a Vercel deployment is
 * always trusted. Any other deployment must set `TRUST_PROXY=1`. Without it a
 * caller on a directly reachable app can send a new address on each request
 * and skip every per-IP limit.
 */
export function trustsProxyHeaders(): boolean {
  if (process.env.VERCEL) return true;
  const value = process.env.TRUST_PROXY?.trim().toLowerCase();
  return value ? TRUST_PROXY_VALUES.has(value) : false;
}

/**
 * The address the platform saw, not one the caller chose.
 *
 * A proxy in front of the app may append to `x-forwarded-for`, so only its
 * last value is the address that proxy saw; the first value is the caller's
 * and changes per request. The Vercel header counts only on Vercel, because a
 * proxy passes a caller's copy of it through. Without a trusted proxy every
 * address header is ignored, so all callers share one bucket.
 */
export function clientIp(request: Request): string {
  if (!trustsProxyHeaders()) return "unknown";
  const vercel = process.env.VERCEL
    ? request.headers.get("x-vercel-forwarded-for")?.trim()
    : undefined;
  if (vercel) return vercel;
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const chain = request.headers.get("x-forwarded-for")?.split(",") ?? [];
  const last = chain[chain.length - 1]?.trim();
  return last || "unknown";
}

export function rateLimited(result: RateLimitResult, message: string) {
  return NextResponse.json(
    { error: message, retryAfterSeconds: result.retryAfterSeconds },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(result.retryAfterSeconds),
      },
    },
  );
}

/** Public write limits. Sized so a family in an emergency is never blocked. */
export const LIMITS = {
  // A family posts one request, and maybe a corrected second one. Three in ten
  // minutes leaves room for that and stops a loop of spam posts.
  createRequestPerPhone: { limit: 3, windowMs: 10 * 60_000 },
  // The day cap catches the slower drip that a short window never sees.
  createRequestPerPhoneDaily: { limit: 6, windowMs: 24 * 60 * 60_000 },
  createRequestPerIp: { limit: 20, windowMs: 10 * 60_000 },
  fulfilAttemptPerCode: { limit: 10, windowMs: 10 * 60_000 },
  requestLookupPerIp: { limit: 60, windowMs: 10 * 60_000 },
  renewPerCode: { limit: 10, windowMs: 10 * 60_000 },
  registerDonorPerPhone: { limit: 5, windowMs: 10 * 60_000 },
  registerDonorPerIp: { limit: 20, windowMs: 10 * 60_000 },
  reportPerReporter: { limit: 5, windowMs: 60 * 60_000 },
  reportPerIp: { limit: 10, windowMs: 60 * 60_000 },
  webChatPerSession: { limit: 20, windowMs: 60_000 },
  webChatPerIp: { limit: 60, windowMs: 60_000 },
  whatsappMessagePerSender: { limit: 30, windowMs: 60_000 },
  telegramMessagePerSender: { limit: 30, windowMs: 60_000 },
  relayPerSender: { limit: 20, windowMs: 60_000 },
  linkAttemptPerSender: { limit: 5, windowMs: 10 * 60_000 },
} satisfies Record<string, RateLimitOptions>;
