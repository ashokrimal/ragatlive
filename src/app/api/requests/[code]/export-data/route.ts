import { NextResponse } from "next/server";
import { getRequestByCode } from "@/server/db";
import { exportRequestData } from "@/server/db";
import { closeTokenMatches } from "@/server/close-token";

type Context = { params: Promise<{ code: string }> };

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: Context) {
  const { code } = await params;
  const found = await getRequestByCode(code);
  if (!found) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const provided = (
    new URL(request.url).searchParams.get("closeToken") ?? ""
  ).trim();
  if (!closeTokenMatches(found.closeTokenHash ?? "", provided)) {
    return NextResponse.json({ error: "invalid_close_token" }, { status: 403 });
  }
  const data = await exportRequestData(code);
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json(
    { data },
    { headers: { "Cache-Control": "no-store" } },
  );
}
