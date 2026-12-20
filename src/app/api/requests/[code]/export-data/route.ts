import { NextResponse } from "next/server";
import { exportRequestData } from "@/server/db";

type Context = { params: Promise<{ code: string }> };

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: Context) {
  const { code } = await params;
  const data = await exportRequestData(code);
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ data });
}