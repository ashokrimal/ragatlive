import { getPool, ready } from "../client";

export async function recordDataRequest(
  subjectType: string,
  subjectId: string | null,
  action: string,
): Promise<void> {
  if (!(await ready())) return;
  await getPool().query(
    `INSERT INTO data_requests (subject_type, subject_id, action, completed_at)
     VALUES ($1, $2, $3, now())`,
    [subjectType, subjectId, action],
  );
}
