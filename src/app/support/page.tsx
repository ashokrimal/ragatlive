import type { Metadata } from "next";
import { SupportPageClient } from "@/components/SupportPageClient";
import {
  buildLedger,
  incomeFromReports,
  LEDGER_EXPENSES,
  LEDGER_INCOME,
} from "@/data/ledger";
import { listApprovedSupporters, listSponsorReports } from "@/server/db";

// The supporter wall and the ledger change when a payment report is approved.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Support the project",
  description:
    "RagatLive is free and open source. Help fund hosting, WhatsApp/SMS costs and the domain so it keeps running for every family that needs blood.",
  alternates: { canonical: "/support" },
  openGraph: {
    title: "Support RagatLive",
    description:
      "Fund the servers, messaging and domain that keep RagatLive free for everyone in Nepal.",
    url: "/support",
  },
  twitter: {
    card: "summary_large_image",
    title: "Support RagatLive",
    description:
      "Fund the servers, messaging and domain that keep RagatLive free for everyone in Nepal.",
  },
};

export default async function SupportPage() {
  const [supporters, approved] = await Promise.all([
    listApprovedSupporters(),
    listSponsorReports("APPROVED"),
  ]);
  const ledger = buildLedger(
    [...LEDGER_INCOME, ...incomeFromReports(approved)],
    LEDGER_EXPENSES,
    new Date().getFullYear(),
  );
  return <SupportPageClient supporters={supporters} ledger={ledger} />;
}
