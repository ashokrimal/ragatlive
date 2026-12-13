import { NextResponse } from "next/server";
import { getRequestAlertDelivery, getRequestByCode } from "@/server/db";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";
import { toPublicRequest } from "@/shared/serialize";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ code: string }> };

// Server-side caps. Max lifetime bounds how long one client can hold a
// worker; the client falls back to polling when the stream ends.
const MAX_STREAM_MS = 5 * 60_000;
const MAX_CONCURRENT_STREAMS = 100;
const POLL_MS = 5_000;
const MAX_POLLS = 120;

const activeStreams = new Set<object>();

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

export async function GET(request: Request, { params }: Context) {
  const { code } = await params;
  const normalized = code.trim().toUpperCase();

  // Rate-limit stream opens before any database work. Each open costs
  // polls until the stream ends, so opening must be throttled.
  const ip = clientIp(request);
  const perIp = await rateLimit(
    `request-stream:ip:${ip}`,
    LIMITS.requestStreamPerIp,
  );
  if (!perIp.allowed) {
    return rateLimited(perIp, "Too many streams from this connection.");
  }
  const perCode = await rateLimit(
    `request-stream:code:${normalized}`,
    LIMITS.requestStreamPerCode,
  );
  if (!perCode.allowed) {
    return rateLimited(perCode, "This request is being watched too often.");
  }
  if (activeStreams.size >= MAX_CONCURRENT_STREAMS) {
    return NextResponse.json(
      { error: "Too many live streams right now." },
      {
        status: 503,
        headers: { "Cache-Control": "no-store", "Retry-After": "30" },
      },
    );
  }

  const streamToken = {};
  activeStreams.add(streamToken);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      let lastPayload = "";
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      const send = (event: string, data: unknown) => {
        if (closed || request.signal.aborted) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        } catch {
          close();
        }
      };

      request.signal.addEventListener("abort", close, { once: true });

      try {
        const initial = await getRequestByCode(normalized);
        if (!initial) {
          send("error", { error: "Request not found." });
          close();
          return;
        }
        const initialPublic = toPublicRequest(initial);
        const initialAlerts = await getRequestAlertDelivery(initial.id).catch(
          () => null,
        );
        lastPayload = JSON.stringify({
          request: initialPublic,
          alerts: initialAlerts,
        });
        send("update", { request: initialPublic, alerts: initialAlerts });

        const deadline = Date.now() + MAX_STREAM_MS;
        let polls = 0;
        while (
          !closed &&
          !request.signal.aborted &&
          Date.now() < deadline &&
          polls < MAX_POLLS
        ) {
          await sleep(POLL_MS, request.signal);
          if (closed || request.signal.aborted) break;
          polls += 1;

          const current = await getRequestByCode(normalized);
          if (!current) {
            send("error", { error: "Request not found." });
            break;
          }
          const currentPublic = toPublicRequest(current);
          const currentAlerts = await getRequestAlertDelivery(current.id).catch(
            () => null,
          );
          const payload = JSON.stringify({
            request: currentPublic,
            alerts: currentAlerts,
          });
          if (payload !== lastPayload) {
            lastPayload = payload;
            send("update", { request: currentPublic, alerts: currentAlerts });
          } else if (!closed && !request.signal.aborted) {
            try {
              controller.enqueue(encoder.encode(`: heartbeat\n\n`));
            } catch {
              break;
            }
          }
        }
      } catch (error) {
        // Fixed client string. The server log keeps the detail.
        console.error("[ragatlive] request stream failed", {
          code: normalized,
          error: error instanceof Error ? error.message : String(error),
        });
        send("error", { error: "Stream failed." });
      } finally {
        activeStreams.delete(streamToken);
        close();
      }
    },
    cancel() {
      activeStreams.delete(streamToken);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
