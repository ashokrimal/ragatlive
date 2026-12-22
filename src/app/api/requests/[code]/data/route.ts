import { NextResponse } from "next/server";
import { getRequestByCode } from "@/server/db";
import { deleteRequestData } from "@/server/db";
import { closeTokenMatches } from "@/server/close-token";

type Context = { params: Promise<{ code: string }> };

export const dynamic = "force-dynamic";

async function submittedToken(request: Request): Promise<string> {
  const fromQuery = new URL(request.url).searchParams.get("closeToken");
  if (fromQuery) return fromQuery.trim();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    return String(body.closeToken ?? "").trim();
  } catch {
    return "";
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const { code } = await params;
  const found = await getRequestByCode(code);
  if (!found) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }
  const provided = await submittedToken(request);
  if (!closeTokenMatches(found.closeTokenHash ?? "", provided)) {
    return NextResponse.json(
      { ok: false, error: "invalid_close_token" },
      { status: 403 },
    );
  }
  const ok = await deleteRequestData(code);
  if (!ok) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
