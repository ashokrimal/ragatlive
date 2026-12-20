import { NextResponse } from "next/server";

import { getRequestByCode } from "@/server/db";
import { getBloodBankFallback } from "@/features/requests/service";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { code } = await params;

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

  const result = await getBloodBankFallback(found.shortCode);
  if (!result) {
    return NextResponse.json({ error: "Could not load fallback." }, { status: 500 });
  }
  return NextResponse.json({ request: result.request.shortCode, banks: result.banks });
}