import { NextResponse } from "next/server";
import { deleteRequestData } from "@/server/db";

type Context = { params: Promise<{ code: string }> };

export const dynamic = "force-dynamic";

export async function DELETE(_request: Request, { params }: Context) {
  const { code } = await params;
  const ok = await deleteRequestData(code);
  if (!ok) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}