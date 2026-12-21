import { ready } from "../client";
import { getPrisma } from "../prisma";
import { makeId } from "@/shared/utils";

export async function recordDataRequest(
  subjectType: string,
  subjectId: string | null,
  action: string,
): Promise<void> {
  if (!(await ready())) return;
  await getPrisma().dataRequest.create({
    data: {
      id: makeId(),
      subjectType,
      subjectId,
      action,
      completedAt: new Date(),
    },
  });
}
