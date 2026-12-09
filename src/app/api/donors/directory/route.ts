import { NextResponse } from "next/server";

import { listDonors } from "@/server/db";
import { buildDonorDirectory } from "@/features/donors/directory";

export const dynamic = "force-dynamic";

/**
 * Public donor directory. Only donors who opted in appear, and only their
 * public profile fields: no phone, email, wa id or exact location.
 */
export async function GET() {
  const donors = await listDonors();
  return NextResponse.json(buildDonorDirectory(donors), {
    headers: { "Cache-Control": "no-store" },
  });
}
