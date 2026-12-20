import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { recordAdminAudit } from "@/server/db";

export const ADMIN_COOKIE_NAME = "ragatlive_admin";
export const ADMIN_LOGIN_PATH = "/admin/login";

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAGIC_LINK_TTL_MS = 15 * 60 * 1000;

export interface AdminAuditEntry {
  at: string;
  actor: string;
  action: string;
  target: string | null;
  metadata?: Record<string, unknown>;
}

const auditLog: AdminAuditEntry[] = [];
const MAX_AUDIT_ENTRIES = 1000;

function secret(): string | null {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.REPORTS_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    null
  );
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string): boolean {
  return adminEmails().includes(email.trim().toLowerCase());
}

function sign(value: string): string {
  const key = secret();
  if (!key) throw new Error("Admin auth is not configured.");
  return createHmac("sha256", key).update(value, "utf8").digest("base64url");
}


export function safeAdminNext(next: unknown): string | null {
  if (typeof next !== "string") return null;
  const value = next.trim();
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return null;
  }
  if (value.includes("\\") || /[\r\n]/.test(value)) return null;
  try {
    const url = new URL(value, "https://ragatlive.invalid");
    if (url.origin !== "https://ragatlive.invalid") return null;
  } catch {
    return null;
  }
  return value;
}

// Aliases for callers and tests that use other names.
export const sanitizeAdminNext = safeAdminNext;
export const normalizeAdminNext = safeAdminNext;
export const isSafeAdminNext = (next: unknown): boolean => safeAdminNext(next) !== null;

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function createMagicLinkToken(
  email: string,
  next: string = "/admin",
): string {
  const normalizedEmail = email.trim().toLowerCase();
  const safeNext = safeAdminNext(next) ?? "/admin";
  const expires = Date.now() + MAGIC_LINK_TTL_MS;
  const payload = `${normalizedEmail}:${expires}:${safeNext}`;
  return Buffer.from(`${payload}.${sign(payload)}`, "utf8").toString("base64url");
}

export function verifyMagicLinkToken(
  token: string,
): { email: string; next: string } | null {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const lastDot = decoded.lastIndexOf(".");
    if (lastDot < 0) return null;
    const payload = decoded.slice(0, lastDot);
    const signature = decoded.slice(lastDot + 1);
    if (!safeEqual(signature, sign(payload))) return null;

    const [email, expiresRaw, ...nextParts] = payload.split(":");
    const expires = Number(expiresRaw);
    if (!email || !Number.isFinite(expires) || expires < Date.now()) return null;
    if (!isAdminEmail(email)) return null;
    const next = safeAdminNext(nextParts.join(":"));
    if (!next) return null;
    return { email, next };
  } catch {
    return null;
  }
}

export function createSessionValue(email: string): string {
  const expires = Date.now() + SESSION_TTL_MS;
  const payload = `${email.trim().toLowerCase()}:${expires}`;
  return Buffer.from(`${payload}.${sign(payload)}`, "utf8").toString("base64url");
}

export function verifySessionValue(
  value: string | undefined | null,
): string | null {
  if (!value) return null;
  try {
    const decoded = Buffer.from(value, "base64url").toString("utf8");
    const lastDot = decoded.lastIndexOf(".");
    if (lastDot < 0) return null;
    const payload = decoded.slice(0, lastDot);
    const signature = decoded.slice(lastDot + 1);
    if (!safeEqual(signature, sign(payload))) return null;
    const [email, expiresRaw] = payload.split(":");
    const expires = Number(expiresRaw);
    if (!email || !Number.isFinite(expires) || expires < Date.now()) return null;
    if (!isAdminEmail(email)) return null;
    return email;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<string | null> {
  const cookieStore = await cookies();
  return verifySessionValue(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
}

export function getAdminSessionFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ADMIN_COOKIE_NAME}=`));
  const value = cookie
    ? decodeURIComponent(cookie.slice(cookie.indexOf("=") + 1))
    : null;
  return verifySessionValue(value);
}

export function isAdminAuthorized(request: Request): boolean {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ADMIN_COOKIE_NAME}=`));
  const cookieValue = cookie ? decodeURIComponent(cookie.slice(cookie.indexOf("=") + 1)) : null;
  if (verifySessionValue(cookieValue)) return true;

  // Temporary migration path for scripts and API clients. Query-string tokens
  // are deliberately not accepted.
  const secretValue = secret();
  if (!secretValue) return false;
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return false;
  const given = auth.slice("Bearer ".length).trim();
  return safeEqual(given, secretValue);
}

export function sessionCookieOptions(value: string, maxAgeSeconds: number) {
  return {
    name: ADMIN_COOKIE_NAME,
    value,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function clearSessionCookieOptions() {
  return {
    name: ADMIN_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
}

export async function recordAdminAction(
  actor: string,
  action: string,
  target: string | null = null,
  metadata?: Record<string, unknown>,
): Promise<void> {
  const entry: AdminAuditEntry = {
    at: new Date().toISOString(),
    actor,
    action,
    target,
    metadata,
  };
  auditLog.push(entry);
  while (auditLog.length > MAX_AUDIT_ENTRIES) auditLog.shift();
  // Persist to PostgreSQL before returning so the write survives a restart.
  // Fall back to the in-memory log when no database is configured.
  try {
    await recordAdminAudit(entry);
  } catch (error) {
    console.warn("[admin:audit] persist failed", error);
  }
  console.info("[admin:audit]", JSON.stringify(entry));
}

export function getAdminAuditLog(): AdminAuditEntry[] {
  return auditLog.slice();
}

export function clearAdminAuditLog(): void {
  auditLog.length = 0;
}

export function generateAdminToken(): string {
  return randomBytes(32).toString("base64url");
}