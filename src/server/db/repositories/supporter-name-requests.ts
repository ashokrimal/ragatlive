import type { SupporterNameRequest as PrismaSupporterNameRequest } from "@/generated/prisma/client";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId } from "@/shared/utils";
import {
  memAddSupporterNameRequest,
  memDoneSupporterNameRequest,
  memListSupporterNameRequests,
} from "../memory";

/**
 * Requests from the /support page to change or remove a public name on the
 * supporter wall. They stay PENDING until the owner acts on the wall and marks
 * the request DONE through `/api/admin/supporter-name-requests`.
 */

export type SupporterNameRequestStatus = "PENDING" | "DONE";

export interface SupporterNameRequestInput {
  currentName: string;
  newName?: string | null;
  reason?: string | null;
}

export interface SupporterNameRequest {
  id: string;
  currentName: string;
  newName: string | null;
  reason: string | null;
  status: SupporterNameRequestStatus;
  createdAt: string;
  reviewedAt: string | null;
}

function mapRow(row: PrismaSupporterNameRequest): SupporterNameRequest {
  return {
    id: row.id,
    currentName: row.currentName,
    newName: row.newName,
    reason: row.reason,
    status: row.status as SupporterNameRequestStatus,
    createdAt: row.createdAt.toISOString(),
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
  };
}

export async function addSupporterNameRequest(
  input: SupporterNameRequestInput,
): Promise<SupporterNameRequest> {
  const currentName = input.currentName.trim();
  const newName = input.newName?.trim() || null;
  const reason = input.reason?.trim() || null;
  if (!(await ready())) {
    return memAddSupporterNameRequest({ currentName, newName, reason });
  }
  const created = await getPrisma().supporterNameRequest.create({
    data: {
      id: makeId(),
      currentName,
      newName,
      reason,
    },
  });
  return mapRow(created);
}

export async function listSupporterNameRequests(
  status?: SupporterNameRequestStatus,
): Promise<SupporterNameRequest[]> {
  if (!(await ready())) {
    return memListSupporterNameRequests(status);
  }
  const rows = await getPrisma().supporterNameRequest.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(mapRow);
}

export async function doneSupporterNameRequest(id: string): Promise<boolean> {
  if (!(await ready())) return memDoneSupporterNameRequest(id);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return false;
  }
  const result = await getPrisma().supporterNameRequest.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "DONE", reviewedAt: new Date() },
  });
  return result.count > 0;
}
