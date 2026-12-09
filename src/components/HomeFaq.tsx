"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { cn } from "@/shared/utils";
import { useLang } from "./LanguageProvider";
import { Reveal } from "./Motion";

export function HomeFaq() {
  const { t } = useLang();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-t border-line bg-paper py-16 sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14">
        <Reveal className="lg:col-span-5">
          <p className="text-sm font-semibold text-blood">{t.faq.eyebrow}</p>
          <h2
            id="faq-heading"
            className="font-display mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
          >
            {t.faq.title}
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft sm:text-[15px]">
            {t.faq.lead}
          </p>
          <div className="mt-6">
            <Link
              href="/donor"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-blood underline-offset-4 hover:underline"
            >
              {t.faq.ctaDonor}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </Reveal>

        <div className="lg:col-span-7">
          <div className="divide-y divide-line border-y border-line bg-white px-5 sm:px-6">
            {t.faq.items.map((item, index) => {
              const isOpen = openIndex === index;
              const panelId = `faq-panel-${index}`;
              const buttonId = `faq-button-${index}`;

              return (
                <div key={item.q} className="py-1">
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenIndex(isOpen ? null : index)}
                      className="flex min-h-12 w-full items-center justify-between gap-4 py-4 text-left text-[15px] font-semibold leading-snug text-ink transition-colors hover:text-blood sm:text-base"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-ink-soft transition-transform duration-150",
                          isOpen && "rotate-180 text-blood",
                        )}
                        aria-hidden
                      />
                    </button>
                  </h3>

                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className="pb-5 pr-6 text-sm leading-[1.68] text-ink-soft sm:text-[15px]"
                    >
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
