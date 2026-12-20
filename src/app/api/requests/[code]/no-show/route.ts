import { NextResponse } from "next/server";
import { getRequestByCode } from "@/server/db";
import { reportDonorNoShow } from "@/features/requests/service";
import { requestOrigin } from "@/shared/utils";
import crypto from "node:crypto";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

function closeTokenMatches(stored: string, provided: string): boolean {
  const providedHash = provided
    ? crypto.createHash("sha256").update(provided).digest("hex")
    : "";
  return (
    stored.length > 0 &&
    providedHash.length === stored.length &&
    crypto.timingSafeEqual(
      Buffer.from(providedHash, "hex"),
      Buffer.from(stored, "hex"),
    )
  );
}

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
  if (found.status !== "ACTIVE") {
    return NextResponse.json(
      { error: `This request is already ${found.status.toLowerCase()}.` },
      { status: 409 },
    );
  }

  const donorPhone = String(body.donorPhone ?? body.phone ?? "").trim();
  if (!donorPhone) {
    return NextResponse.json({ error: "Missing donorPhone." }, { status: 400 });
  }

  const provided = String(body.closeToken ?? "").trim();
  if (!closeTokenMatches(found.closeTokenHash ?? "", provided)) {
    return NextResponse.json({ error: "Invalid close token." }, { status: 403 });
  }

  const origin = requestOrigin(request);
  const result = await reportDonorNoShow(found.shortCode, donorPhone, origin);
  if (!result) {
    return NextResponse.json({ error: "Could not report no-show." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}