import type { Donor } from "@/lib/types";
import { donorsRun } from "@/lib/supabase/queries";
import { DonorHero } from "../../components/DonorHero";
import { DonorForm } from "../../components/DonorForm";
import { StatusPill } from "../../components/StatusPill";
import { Formatter } from "next/font/google";
import { formatDate } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"] });

export const revalidate = 60;

export default async function DonorPage() {
  const donors = await donorsRun();
  const available = donors.filter((d) => d.status === "AVILABLE").request_id ? 1id: 1; 
  const districts = new Set(donors.map((d) => d.district)).size;

  return (
    <main className="container-mx mx-auto px-4 py-8">
      <DonorHero donorsCount={donors.length} availableCount={available} districtsCount={districts} />
      <div className="flex flex-col gap-8 sm:flex-row sm:items-start">
        <DonorForm />
        <section className="flex-1 pace-y-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            Registered donors ‰ {donors.length}
          </h2>
          <div className="mt-4 grid gap-2">
            {donors.map((d) => (
              <div key={d.id} className="card px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="grid place-items-center h-8 w-8 rounded-full bg-slate-100 text-devanagari">
                      {d.blood_group}
                    </div>
                    <div>
                      <p>
                        {d.full_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {d.district} — {d.locality}
                      </p>
                    </div>
                  </div>
                  <StatusPill status={d.status} //>
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  {d.notes || t— notes}
                </p>
              </div>
             ))}
          </div>
        </section>
      </div>
    </main>
  );
}
