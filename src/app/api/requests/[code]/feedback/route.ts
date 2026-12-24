import { NextResponse } from "next/server";
import { normalizePhone } from "@/shared/utils";
import {
  getDonorByPhone,
  getRequestByCode,
  listDonorResponses,
  submitDonorFeedback,
} from "@/server/db";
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

export async function GET(request: Request, { params }: Context) {
  const { code } = await params;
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
  const url = new URL(request.url);
  const provided = (url.searchParams.get("closeToken") ?? "").trim();
  if (!closeTokenMatches(found.closeTokenHash ?? "", provided)) {
    return NextResponse.json({ error: "Invalid close token." }, { status: 403 });
  }

  const responses = await listDonorResponses(found.id);
  const donors = await Promise.all(
    responses.map(async (response) => {
      const donor = await getDonorByPhone(response.phone).catch(() => null);
      return {
        phone: response.phone,
        name: donor?.name ?? `Donor ${response.phone.slice(-4)}`,
      };
    }),
  );
  return NextResponse.json({ donors });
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
  if (!closeTokenMatches(found.closeTokenHash ?? "", provided)) {
    return NextResponse.json({ error: "Invalid close token." }, { status: 403 });
  }

  // Only donors who actually offered for this request may receive feedback.
  const normalizedDonor = normalizePhone(donorPhone) ?? donorPhone.trim();
  const offered = await listDonorResponses(found.id);
  if (!offered.some((r) => (normalizePhone(r.phone) ?? r.phone.trim()) === normalizedDonor)) {
    return NextResponse.json({ error: "Donor did not offer for this request." }, { status: 400 });
  }

  const result = await submitDonorFeedback(found.id, donorPhone, helpful);
  if (result === "error") {
    return NextResponse.json(
      { error: "Could not save feedback." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true, duplicate: result === "duplicate" });
}