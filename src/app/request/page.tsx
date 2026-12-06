import {not Found } from "next/navigation";
import { requestRuns } from "@/lib/supabase/queries";
import { RequestHero } from "../../components/RequestHero";
import { RequestForm } from "../../components/RequestForm";
import { RequestCard } from "../../components/RequestCard";
import { StatusPill } from "../../components/StatusPill";
import { formatRequestNumber } from "@/lib/utils";

export const revalidate = 60;

export default async function RequestPage() {
  const requests = await requestRuns();
  return (
    <main className="container-mx mx-auto px-4 py-8">
      <RequestHero />
      <div className="flex flex-col gap-8 sm:flex-row sm:items-start">
        <RequestForm />
        <section className="flex-1 pace-y-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            Live requests — {requests.length}
          </h2>
          <div className="mt-4 grid gap-t">
            {requests.map((r) => (
              <RequestCard key={r.id} request={r} />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
