import { redirect } from "next/navigation";
import { listAbuseReports, getRequestByCode } from "@/server/db";
import { ModerationQueue } from "@/components/ModerationQueue";
import { getAdminSession } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getServerDict();
  return { title: t.admin.moderationTitle };
}

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

type ModerationItem = {
  shortCode: string;
  reportCount: number;
  reasons: string[];
  latestReportAt: string;
  requestStatus: string | null;
  bloodGroup: string | null;
  district: string | null;
  hospitalName: string | null;
};

export default async function AdminModerationPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();

  const reports = await listAbuseReports(undefined, 500);
  const grouped = new Map<
    string,
    { shortCode: string; count: number; reasons: string[]; latest: string }
  >();
  for (const r of reports) {
    const key = r.shortCode.toUpperCase();
    const existing = grouped.get(key);
    if (existing) {
      existing.count += 1;
      if (!existing.reasons.includes(r.reason)) existing.reasons.push(r.reason);
      if (r.createdAt > existing.latest) existing.latest = r.createdAt;
    } else {
      grouped.set(key, {
        shortCode: r.shortCode,
        count: 1,
        reasons: [r.reason],
        latest: r.createdAt,
      });
    }
  }

  const items: ModerationItem[] = await Promise.all(
    Array.from(grouped.values()).map(async (g) => {
      const req = await getRequestByCode(g.shortCode).catch(() => null);
      return {
        shortCode: g.shortCode,
        reportCount: g.count,
        reasons: g.reasons,
        latestReportAt: g.latest,
        requestStatus: req?.status ?? null,
        bloodGroup: req?.bloodGroup ?? null,
        district: req?.district ?? null,
        hospitalName: req?.hospitalName ?? null,
      };
    }),
  );
  items.sort((a, b) => b.reportCount - a.reportCount);

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">{t.admin.moderationTitle}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {t.admin.moderationLead}
      </p>
      <div className="mt-6">
        <ModerationQueue initial={items} />
      </div>
    </main>
  );
}
