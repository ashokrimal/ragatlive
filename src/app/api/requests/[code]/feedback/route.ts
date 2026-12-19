import { NextResponse } from "next/server";
import {
  getRequestByCode,
  submitDonorFeedback,
} from "@/server/db";
import crypto from "node:crypto";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, { params }: Context) {
  const { code } = await params;
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const found = await getRequestByCode(code);
  if (!found) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  if (found.status !== "FULFILLED") {
    return NextResponse.json(
      { error: "Feedback is only accepted after fulfillment." },
      { status: 409 },
    );
  }

  const donorPhone = String(body.donorPhone ?? body.phone ?? "").trim();
  const helpful = Boolean(body.helpful);
  if (!donorPhone) {
    return NextResponse.json({ error: "Missing donorPhone." }, { status: 400 });
  }

  // Gate on the close token issued at creation time.
  const provided = String(body.closeToken ?? "").trim();
  const providedHash = provided
    ? crypto.createHash("sha256").update(provided).digest("hex")
    : "";
  const stored = found.closeTokenHash ?? "";
  const match =
    stored.length > 0 &&
    providedHash.length === stored.length &&
    crypto.timingSafeEqual(
      Buffer.from(providedHash, "hex"),
      Buffer.from(stored, "hex"),
    );
  if (!match) {
    return NextResponse.json({ error: "Invalid close token." }, { status: 403 });
  }

  const ok = await submitDonorFeedback(found.id, donorPhone, helpful);
  return NextResponse.json({ ok });
}