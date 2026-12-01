import Link from "next/link";
import { Droplet, Github } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2 text-ink">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-blood text-white">
              <Droplet className="h-4 w-4" fill="currentColor" />
            </span>
            <span className="text-base font-bold tracking-tight">
              Ragat<span className="text-blood">Live</span>
            </span>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
            Zero-login emergency blood coordination for Nepal. Built so a
            relative at the hospital gate can ask for help in under 30 seconds —
            and stop the phone calls the moment blood is found.
          </p>
          <p className="nepali mt-3 text-xs text-slate-500">
            रगत खोज्नुहोस्, स्टाटस अपडेट राख्नुहोस्।
          </p>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Use RagatLive
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li><Link className="hover:text-blood" href="/">Live request board</Link></li>
            <li><Link className="hover:text-blood" href="/request">Post a request</Link></li>
            <li><Link className="hover:text-blood" href="/donor">Register as a donor</Link></li>
            <li><Link className="hover:text-blood" href="/whatsapp">Try the WhatsApp bot</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Open source
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li className="flex items-center gap-2">
              <Github className="h-3.5 w-3.5" /> MIT licensed
            </li>
            <li>Self-hostable · regional instances</li>
            <li>English · नेपाली · Roman Nepali</li>
            <li>
              <Link className="hover:text-blood" href="/contributors">
                Contributors
              </Link>
            </li>
            <li>
              <a className="hover:text-blood" href="/support">
                Support the project
              </a>
            </li>
            <li className="pt-2 text-xs text-slate-400">
              Contact numbers are hidden automatically once a request closes.
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} RagatLive · Nepal blood network</p>
          <p>Made for low-bandwidth 3G/4G networks · no account needed</p>
        </div>
      </div>
    </footer>
  );
}
