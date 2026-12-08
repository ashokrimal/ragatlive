/**
 * Next.js calls this once per server start. Validating here means a missing
 * secret stops the deployment instead of surfacing on the first request.
 */
export async function register(): Promise<void> {
  // `next build` also loads instrumentation; there is no runtime config yet.
  if (process.env.NEXT_PHASE) return;
  const { assertEnv } = await import("./config/env");
  assertEnv();
}
