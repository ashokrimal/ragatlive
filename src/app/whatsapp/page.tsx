import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Code2,
  Droplet,
  MessageCircle,
  Radio,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WhatsAppSimulator } from "@/components/WhatsAppSimulator";

export const metadata: Metadata = {
  title: "WhatsApp bot",
  description:
    "Post a blood request, register as a donor, or close a request with DONE — straight from WhatsApp. Try the bot in the browser.",
};

const flows = [
  {
    icon: MessageCircle,
    title: "Create a request",
    example: "O+ ragat chahiyo Lumbini Hospital Butwal urgent 2 pint",
    copy: "The bot collects missing details, publishes a 12-hour request and returns a live tracking link with action buttons.",
  },
  {
    icon: ShieldCheck,
    title: "Verify a web request",
    example: "Confirm #R482",
    copy: "The family confirms from the same WhatsApp number used on the website form. The request then appears on the live board.",
  },
  {
    icon: Droplet,
    title: "Respond as a donor",
    example: "Donate #R482",
    copy: "Registered, eligible and blood-compatible donors receive the family contact privately in WhatsApp.",
  },
  {
    icon: CheckCircle2,
    title: "Close it with DONE",
    example: "DONE",
    copy: "The requester's most recent active request is marked fulfilled and the public contact number is hidden.",
  },
  {
    icon: Radio,
    title: "Register and manage alerts",
    example: "Register donor A+ Kathmandu · PAUSE · RESUME",
    copy: "Register a blood group and location, pause or resume visibility, and log donations with the 90-day cooldown.",
  },
];

export default function WhatsAppPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
        <div className="grid gap-10 lg:grid-cols-[1fr_430px] lg:gap-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-safe-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-green-700">
              <Bot className="h-3 w-3" /> Omnichannel entry
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
              The same request,
              <br className="hidden sm:block" /> from a WhatsApp message.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
              Nobody at a hospital gate wants to install an app. This bot reads
              the message people already know how to send, posts it to the live
              board, and keeps both sides in sync. Try a real conversation here.
            </p>

            <div className="mt-6 space-y-3">
              {flows.map((flow) => (
                <div
                  key={flow.title}
                  className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blood-soft text-blood">
                    <flow.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[13px] font-bold text-ink">{flow.title}</p>
                    <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
                      {flow.copy}
                    </p>
                    <p className="mt-2 rounded-md bg-paper px-2 py-1 font-mono text-[10.5px] leading-relaxed text-slate-500">
                      {flow.example}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-ink p-4 text-white">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.11em] text-slate-300">
                <Code2 className="h-3.5 w-3.5" /> Same handler, real webhook
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-slate-300">
                This demo calls <span className="font-mono text-white">/api/whatsapp/simulate</span>,
                which runs the exact handler behind{" "}
                <span className="font-mono text-white">/api/webhooks/whatsapp</span>.
                Point Meta&apos;s Cloud API at the webhook and it works unchanged.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/request" className="btn btn-blood text-[13px]">
                Post on the web instead <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/" className="btn btn-outline text-[13px]">
                See the live board
              </Link>
            </div>
          </div>

          <div className="lg:pt-2">
            <div className="mb-3 flex items-center justify-between text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Interactive demo
              </span>
              <span>No credentials needed</span>
            </div>
            <WhatsAppSimulator />
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
