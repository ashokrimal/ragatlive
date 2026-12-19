import { NextResponse } from "next/server";
import { addSupporterNameRequest } from "@/server/db";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";

/**
 * Requests from the /support page to change or remove a public name on the
 * supporter wall. No account or contact detail is required. The request is
 * stored as PENDING and never changes the wall by itself; the owner reviews it
 * through `/api/admin/supporter-name-requests`.
 */

export const dynamic = "force-dynamic";

const NAME_MAX = 60;
const REASON_MAX = 200;

function text(value: unknown): string {
  return String(value ?? "").trim();
}

export async function POST(request: Request) {
  const limited = await rateLimit(
    `supporter-name-request:${clientIp(request)}`,
    LIMITS.supporterNameRequestPerIp,
  );
  if (!limited.allowed) {
    return rateLimited(
      limited,
      "Too many requests from this connection. Please wait and try again.",
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const currentName = text(body.name);
  if (!currentName) {
    return NextResponse.json(
      { error: "Enter the name shown on the supporter wall.", field: "name" },
      { status: 400 },
    );
  }
  if (currentName.length > NAME_MAX) {
    return NextResponse.json(
      { error: "That name is too long.", field: "name" },
      { status: 400 },
    );
  }

  const newName = text(body.newName);
  if (newName.length > NAME_MAX) {
    return NextResponse.json(
      { error: "That name is too long.", field: "newName" },
      { status: 400 },
    );
  }
  if (newName && newName === currentName) {
    return NextResponse.json(
      {
        error: "Enter a different name, or leave it empty to remove your name.",
        field: "newName",
      },
      { status: 400 },
    );
  }

  const reason = text(body.reason);
  if (reason.length > REASON_MAX) {
    return NextResponse.json(
      { error: "That reason is too long.", field: "reason" },
      { status: 400 },
    );
  }

  const created = await addSupporterNameRequest({
    currentName,
    newName: newName || null,
    reason: reason || null,
  });

  return NextResponse.json(
    { ok: true, id: created.id },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
