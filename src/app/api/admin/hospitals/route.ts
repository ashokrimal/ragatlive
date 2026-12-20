import { isAdminAuthorized } from "@/server/auth/admin";
import { NextResponse } from "next/server";
import {
  addVerifiedHospital,
  listVerifiedHospitals,
  removeVerifiedHospital,
} from "@/server/db";
import { getAdminSessionFromRequest, recordAdminAction } from "@/server/auth/admin";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  return isAdminAuthorized(request);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const hospitals = await listVerifiedHospitals();
  return NextResponse.json({ hospitals, count: hospitals.length });
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const name = String(body.name ?? "").trim();
  const district = String(body.district ?? "").trim();
  if (name.length < 2) {
    return NextResponse.json(
      { error: "Hospital name is required.", field: "name" },
      { status: 400 },
    );
  }
  if (district.length < 2) {
    return NextResponse.json(
      { error: "District is required.", field: "district" },
      { status: 400 },
    );
  }
  const hospital = await addVerifiedHospital(name, district);
  const actor = getAdminSessionFromRequest(request) ?? "api";
  await recordAdminAction(actor, "hospital.add", hospital.id ?? null, { name, district });
  return NextResponse.json({ hospital }, { status: 201 });
}

export async function DELETE(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id." }, { status: 400 });
  }
  const removed = await removeVerifiedHospital(id);
  const actor = getAdminSessionFromRequest(request) ?? "api";
  if (removed) await recordAdminAction(actor, "hospital.remove", id);
  if (!removed) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
