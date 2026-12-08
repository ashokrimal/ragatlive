import { NextResponse } from "next/server";
import { getRequestAlertDelivery, getRequestByCode } from "@/server/db";
import { toPublicRequest } from "@/shared/serialize";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ code: string }> };

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

export async function GET(_request: Request, { params }: Context) {
  const { code } = await params;
  const normalized = code.trim().toUpperCase();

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
        if (closed || _request.signal.aborted) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        } catch {
          close();
        }
      };

      _request.signal.addEventListener("abort", close, { once: true });

      try {
        const initial = await getRequestByCode(normalized);
        if (!initial) {
          send("error", { error: "Request not found." });
          close();
          return;
        }
        const initialPublic = toPublicRequest(initial);
        const initialAlerts = await getRequestAlertDelivery(initial.id).catch(() => null);
        lastPayload = JSON.stringify({ request: initialPublic, alerts: initialAlerts });
        send("update", { request: initialPublic, alerts: initialAlerts });

        while (!closed && !_request.signal.aborted) {
          await sleep(2000, _request.signal);
          if (closed || _request.signal.aborted) break;

          const current = await getRequestByCode(normalized);
          if (!current) {
            send("error", { error: "Request not found." });
            break;
          }
          const currentPublic = toPublicRequest(current);
          const currentAlerts = await getRequestAlertDelivery(current.id).catch(() => null);
          const payload = JSON.stringify({ request: currentPublic, alerts: currentAlerts });
          if (payload !== lastPayload) {
            lastPayload = payload;
            send("update", { request: currentPublic, alerts: currentAlerts });
          } else if (!closed && !_request.signal.aborted) {
            try {
              controller.enqueue(encoder.encode(`: heartbeat\n\n`));
            } catch {
              break;
            }
          }
        }
      } catch (error) {
        send("error", {
          error: error instanceof Error ? error.message : "Stream failed.",
        });
      } finally {
        close();
      }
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