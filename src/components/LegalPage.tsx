import type { ReactNode } from "react";

import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export interface LegalSection {
  heading: string;
  body: ReactNode;
}

export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
          RagatLive
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-[12px] text-ink-soft">Last updated: {updated}</p>
        <p className="mt-5 text-[14px] leading-relaxed text-ink-soft">{intro}</p>

        <div className="mt-8 space-y-8">
          {sections.map((section, index) => (
            <section key={section.heading} aria-labelledby={`section-${index}`}>
              <h2
                id={`section-${index}`}
                className="text-lg font-bold tracking-tight text-ink"
              >
                {index + 1}. {section.heading}
              </h2>
              <div className="mt-2 space-y-3 text-[13.5px] leading-relaxed text-ink-soft">
                {section.body}
              </div>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
