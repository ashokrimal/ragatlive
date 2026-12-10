import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CircleDot,
  GitCommitVertical,
  GitPullRequest,
  Sparkles,
  Users,
} from "lucide-react";
import { GithubMark } from "@/components/GithubMark";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  FORK_URL,
  GOOD_FIRST_ISSUES_URL,
  getContributors,
  ISSUES_URL,
  NEW_ISSUE_URL,
  REPO_NAME,
  REPO_OWNER,
  REPO_URL,
} from "@/shared/contributors";

// Render per request so a GitHub failure is never baked into an hour of cached
// HTML. The report itself is still cached for an hour in the data cache (see
// src/lib/contributors.ts), so in steady state GitHub is called at most twice
// an hour.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contributors",
  description:
    "Everyone who has built RagatLive, with the features they shipped and their role — read live from the repository's commit history.",
  alternates: { canonical: "/contributors" },
  openGraph: {
    title: "Contributors · RagatLive",
    description:
      "Everyone who has built RagatLive, with the features they shipped and their role.",
    url: "/contributors",
  },
};

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

const GUIDES = [
  {
    title: "Add a language",
    copy: "Add a new interface language or fix a translation. One dictionary file and one registry entry.",
    href: `${REPO_URL}/blob/main/docs/adding-a-language.md`,
  },
  {
    title: "Extend a feature",
    copy: "Add a page, API route, bot channel, cron job, database table, env var or test.",
    href: `${REPO_URL}/blob/main/docs/extending-features.md`,
  },
  {
    title: "Contribution rules",
    copy: "Setup, checks, privacy rules and the pull request steps every change must follow.",
    href: `${REPO_URL}/blob/main/CONTRIBUTING.md`,
  },
];

const STEPS = [
  {
    title: "Find something to fix",
    copy: "Check the open issues, or open one describing what is broken or missing. Small, focused changes are easiest to review — a parser case, a translation, a bug on a slow connection.",
    href: ISSUES_URL,
    label: "Browse open issues",
  },
  {
    title: "Fork and build",
    copy: "Fork the repo, run `npm install && npm run dev` with any PostgreSQL URL, and keep `npm test` green. Keep the zero-login, low-bandwidth promise intact.",
    href: FORK_URL,
    label: "Fork the repository",
  },
  {
    title: "Send a pull request",
    copy: "Open a PR against `main` explaining the problem it solves. Once merged, your name, role and the features you shipped appear on this page automatically.",
    href: NEW_ISSUE_URL,
    label: "Start a discussion",
  },
];

export default async function ContributorsPage() {
  const report = await getContributors();
  const contributors = report.contributors;
  const lastSynced = new Date(report.fetchedAt).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="min-h-screen bg-paper hinge-aware">
      <SiteHeader />

      <main id="main-content" tabIndex={-1}>
        <section className="hero-grid relative overflow-hidden bg-ink text-white">
          <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] text-white/90">
              <span className="live-dot text-red-400" />
              Open source · MIT licensed
            </div>
            <h1 className="mt-5 text-[2.3rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
              Built in the open.
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/85">
              RagatLive is volunteer work. Every person below has shipped part of
              it — their role and features are read from the repository&apos;s commit
              history on GitHub, so this page updates itself as the project grows.
            </p>

            <dl className="mt-8 grid max-w-xl grid-cols-3 gap-3">
              {[
                { label: "Contributors", value: contributors.length },
                { label: "Commits", value: report.totalCommits },
                { label: "Repo", value: REPO_NAME },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-3"
                >
                  <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/75">
                    {item.label}
                  </dt>
                  <dd className="tabular mt-1 break-words text-xl font-extrabold text-white">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href="#join"
                className="btn min-h-11 bg-white px-4 text-[14px] text-ink hover:bg-paper"
              >
                <Sparkles className="h-4 w-4 text-blood" />
                Become a contributor
              </Link>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn min-h-11 border border-white/25 bg-white/5 px-4 text-[14px] text-white hover:bg-white/10"
              >
                <GithubMark className="h-4 w-4" />
                {REPO_OWNER}/{REPO_NAME}
              </a>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
                The people
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                Contributors
              </h2>
            </div>
            <p className="text-xs text-ink-soft">
              {report.available ? (
                <>
                  Auto-fetched from GitHub · {lastSynced}
                </>
              ) : (
                <>Live data unavailable right now</>
              )}
            </p>
          </div>

          {!report.available && (
            <div className="mt-6 rounded-2xl border border-line bg-white p-6">
              <p className="text-sm leading-relaxed text-ink-soft">
                GitHub didn&apos;t answer just now (rate limit, outage, or a private
                repository configuration). The contributor list is still available
                on GitHub:
              </p>
              <a
                href={`${REPO_URL}/graphs/contributors`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline mt-4 min-h-11"
              >
                <GithubMark className="h-4 w-4" />
                View contributors on GitHub
              </a>
            </div>
          )}

          {contributors.length > 0 && (
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {contributors.map((person, index) => {
                const since = formatDate(person.firstCommitAt);
                return (
                  <li
                    key={person.login}
                    className="relative overflow-hidden rounded-2xl border border-line bg-white p-5 transition-colors hover:border-ink/30"
                  >
                    <div className="flex items-start gap-4">
                      <a
                        href={person.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0"
                        aria-label={`${person.login} on GitHub`}
                      >
                        {/* GitHub avatars are remote; plain img avoids remotePatterns config. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={person.avatarUrl}
                          alt=""
                          width={56}
                          height={56}
                          loading="lazy"
                          className="h-14 w-14 rounded-xl border border-line bg-paper object-cover"
                        />
                      </a>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <a
                            href={person.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 items-center break-words text-[15px] font-bold text-ink hover:text-blood"
                          >
                            @{person.login}
                          </a>
                          {index === 0 && !person.isBot && (
                            <span className="rounded-full bg-blood-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blood">
                              Top contributor
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[13px] font-medium text-ink-soft">
                          {person.role}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="tabular text-lg font-extrabold leading-none text-ink">
                          {person.commits}
                        </p>
                        <p className="text-[10px] uppercase tracking-wide text-ink-soft">
                          commits
                        </p>
                      </div>
                    </div>

                    <div className="mt-4" aria-hidden>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper">
                        <div
                          className="h-full rounded-full bg-blood"
                          style={{ width: `${Math.max(4, Math.round(person.share * 100))}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-ink-soft">
                        {Math.max(1, Math.round(person.share * 100))}% of recorded
                        commits
                        {since ? ` · contributing since ${since}` : ""}
                      </p>
                    </div>

                    {person.features.length > 0 ? (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {person.features.map((feature) => (
                          <li
                            key={feature}
                            className="rounded-md border border-line bg-paper px-2 py-1 text-[11px] font-medium text-ink"
                          >
                            {feature}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-[11px] text-ink-soft">
                        Contributions predate the recent commit window — see their
                        GitHub history.
                      </p>
                    )}

                    {person.recentWork.length > 0 && (
                      <div className="mt-3 border-t border-line pt-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                          Recent work
                        </p>
                        <ul className="mt-1.5 space-y-1">
                          {person.recentWork.map((work) => (
                            <li
                              key={work}
                              className="flex gap-1.5 text-[12px] leading-snug text-ink-soft"
                            >
                              <GitCommitVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-soft" />
                              <span className="min-w-0 break-words">{work}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section id="join" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
                  Your turn
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                  Become a contributor
                </h2>
              </div>
              <p className="max-w-md text-sm text-ink-soft">
                Any merge lands you on this page with the features you shipped.
                There is no application form and no minimum size — a parser case or
                a Nepali translation counts.
              </p>
            </div>

            <ol className="mt-7 grid gap-4 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="relative rounded-xl border border-line bg-paper/70 p-5"
                >
                  <span className="absolute right-4 top-4 font-mono text-[11px] font-semibold text-ink-soft">
                    0{index + 1}
                  </span>
                  <span className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-white text-blood shadow-sm">
                    {index === 0 ? (
                      <CircleDot className="h-[18px] w-[18px]" />
                    ) : index === 1 ? (
                      <GitCommitVertical className="h-[18px] w-[18px]" />
                    ) : (
                      <GitPullRequest className="h-[18px] w-[18px]" />
                    )}
                  </span>
                  <h3 className="mt-3.5 text-[15px] font-bold text-ink">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                    {step.copy}
                  </p>
                  <a
                    href={step.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-blood hover:underline"
                  >
                    {step.label}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </li>
              ))}
            </ol>

            <div className="mt-7 rounded-xl border border-line bg-paper/70 p-5">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                <BookOpen className="h-3.5 w-3.5" /> Contributor guides
              </p>
              <ul className="mt-3 grid gap-3 sm:grid-cols-3">
                {GUIDES.map((guide) => (
                  <li key={guide.title}>
                    <a
                      href={guide.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group block h-full rounded-lg border border-line-strong bg-white p-4 transition-colors hover:border-ink/30"
                    >
                      <span className="flex items-center justify-between gap-2 text-[13px] font-bold text-ink group-hover:text-blood">
                        {guide.title}
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </span>
                      <span className="mt-1.5 block text-[12px] leading-relaxed text-ink-soft">
                        {guide.copy}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink px-5 py-4 text-white">
              <p className="text-[13px] text-white/85">
                <Users className="mr-1.5 inline h-4 w-4 text-red-300" />
                Good first issues are labelled and small by design.
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={GOOD_FIRST_ISSUES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn min-h-11 bg-white px-4 text-[13px] text-ink hover:bg-paper"
                >
                  <Sparkles className="h-4 w-4 text-blood" />
                  Good first issues
                </a>
                <a
                  href={NEW_ISSUE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn min-h-11 border border-white/25 bg-white/5 px-4 text-[13px] text-white hover:bg-white/10"
                >
                  Suggest an idea
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
