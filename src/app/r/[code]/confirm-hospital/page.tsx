import { notFound } from "next/navigation";
import { getRequestByCode, getHospitalConfirmation } from "@/server/db";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { HospitalConfirmationForm } from "@/components/HospitalConfirmationForm";
import { getServerDict } from "@/shared/i18n/server";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ token?: string }>;
};

export default async function ConfirmHospitalPage({ params, searchParams }: PageProps) {
  const { code } = await params;
  const { token } = await searchParams;
  const request = await getRequestByCode(code);
  if (!request) notFound();
  const info = await getHospitalConfirmation(code);
  const t = await getServerDict();

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-xl px-4 py-8">
        <h1 className="text-2xl font-extrabold text-ink">
          {t.admin.hospitalConfirmationTitle}
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          {t.admin.hospitalConfirmationLead}
        </p>

        <div className="mt-6 rounded-lg border border-ink/10 bg-white p-4 text-sm">
          <p>
            <strong>{request.hospitalName}</strong> — {request.city}, {request.district}
          </p>
          <p className="mt-1 text-ink-soft">
            {request.bloodGroup} · {request.unitsNeeded} unit
            {request.unitsNeeded > 1 ? "s" : ""} · {request.urgency}
          </p>
          <p className="mt-1 text-ink-soft">Status: {request.status}</p>
        </div>

        {request.status !== "ACTIVE" ? (
          <p className="mt-6 text-sm text-ink-soft">
            {t.admin.hospitalConfirmationClosed}
          </p>
        ) : !token ? (
          <p className="mt-6 text-sm text-ink-soft">
            {t.admin.hospitalConfirmationNoToken}
          </p>
        ) : (
          <div className="mt-6">
            <HospitalConfirmationForm
              code={request.shortCode}
              token={token}
              initialConfirmed={info.confirmed}
              initialName={info.confirmedByName}
              initialRole={info.confirmedByRole}
            />
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}