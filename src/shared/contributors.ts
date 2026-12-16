/**
 * Contributor data for /contributors.
 *
 * Everything here is derived from the public GitHub API — there is no
 * hand-maintained list to drift out of date:
 *   - `contributors` gives each login, avatar and total commit count
 *   - the last 100 commits give messages, which are mapped to the features
 *     that person actually shipped, plus their first/last activity
 *
 * Both requests are cached for an hour, and the assembled report is cached for
 * the same hour in the Next.js data cache, so a busy day costs at most two
 * GitHub calls per hour instead of two per page view. The page degrades to an
 * "unavailable" state instead of failing, so a GitHub outage or an exhausted
 * rate limit never breaks the site. Set GITHUB_TOKEN to raise the rate limit.
 */

import { unstable_cache } from "next/cache";

const API = "https://api.github.com";

export const REPO_OWNER = process.env.NEXT_PUBLIC_REPO_OWNER ?? "ashokrimal";
export const REPO_NAME = process.env.NEXT_PUBLIC_REPO_NAME ?? "ragatlive";

const REVALIDATE_SECONDS = 3600;
const COMMIT_SAMPLE = 100;

interface GitHubContributor {
  login: string;
  avatar_url: string;
  html_url: string;
  contributions: number;
  type?: string;
}

interface GitHubCommit {
  sha: string;
  commit: {
    message: string;
    author: { name?: string | null; date?: string | null } | null;
  };
  author: { login?: string } | null;
}

/** Commit messages that mean "this area of the product was built or changed". */
const FEATURE_RULES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /postgres|persistence|database|\bdb\b|migration|prisma/i, label: "PostgreSQL persistence" },
  { pattern: /rate.?limit|redis|upstash|throttl/i, label: "Rate limiting" },
  { pattern: /whatsapp|webhook|bot\b|parser/i, label: "WhatsApp bot & parser" },
  { pattern: /\bpwa\b|manifest|service.?worker|offline|install|icon/i, label: "Installable app" },
  { pattern: /donor|eligib|cooldown|blood.?group|compatib/i, label: "Donor network" },
  { pattern: /board|live|feed|card|request form|status page|\/r\//i, label: "Live request board" },
  { pattern: /seed|district|province|hospital|location|nepal/i, label: "Nepal location data" },
  { pattern: /design|style|layout|responsive|tailwind|motion|ui\b/i, label: "Interface design" },
  { pattern: /readme|docs?|\.env|comment|document/i, label: "Documentation" },
  { pattern: /test|spec|assert|coverage/i, label: "Test coverage" },
  { pattern: /deploy|vercel|config|build|next\.config/i, label: "Build & deployment" },
  { pattern: /support|redirect|contributor/i, label: "Support & community" },
];

export interface ContributorProfile {
  login: string;
  avatarUrl: string;
  htmlUrl: string;
  commits: number;
  /** Share of all recorded commits, 0–1. */
  share: number;
  role: string;
  features: string[];
  /** Latest commit subjects, newest first — the person's visible work. */
  recentWork: string[];
  firstCommitAt: string | null;
  lastCommitAt: string | null;
  isBot: boolean;
}

export interface ContributorReport {
  available: boolean;
  contributors: ContributorProfile[];
  totalCommits: number;
  fetchedAt: string;
}

/** Map a set of commit messages to human-readable feature labels. */
export function inferFeatures(messages: string[]): string[] {
  const found: string[] = [];
  for (const { pattern, label } of FEATURE_RULES) {
    if (messages.some((message) => pattern.test(message))) found.push(label);
  }
  return found;
}

/** Roles are inferred from the share of commits and the areas touched. */
export function inferRole(input: {
  login: string;
  share: number;
  features: string[];
  isBot: boolean;
  owner?: string;
}): string {
  const { login, share, features, isBot } = input;
  const owner = (input.owner ?? REPO_OWNER).toLowerCase();

  if (isBot) return "Automation";
  if (login.toLowerCase() === owner) return "Creator & maintainer";
  // Someone whose only commits are docs is a docs contributor at any volume.
  if (features.length > 0 && features.every((feature) => feature === "Documentation")) {
    return "Documentation contributor";
  }
  if (share >= 0.5) return "Lead maintainer";
  if (share >= 0.15) return "Core contributor";
  return "Contributor";
}

export function isBotLogin(login: string, type?: string): boolean {
  return type === "Bot" || /\[bot\]$/i.test(login) || /^(github-actions|dependabot)$/i.test(login);
}

/**
 * Thrown when GitHub does not answer. `unstable_cache` does not store a thrown
 * result, so a brief outage is retried on the next request instead of being
 * served as "unavailable" for the full hour.
 */
class ContributorsFetchError extends Error {
  constructor() {
    super("GitHub did not return contributor data");
    this.name = "ContributorsFetchError";
  }
}

async function github<T>(path: string): Promise<T> {
  const token = process.env.GITHUB_TOKEN;
  try {
    const response = await fetch(`${API}${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "ragatlive-contributors",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!response.ok) {
      console.warn(`[ragatlive] GitHub ${path} -> ${response.status}`);
      throw new ContributorsFetchError();
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ContributorsFetchError) throw error;
    console.warn(`[ragatlive] GitHub ${path} failed`, error);
    throw new ContributorsFetchError();
  }
}

/** Build the contributor report from raw GitHub data. Exported for tests. */
export function buildContributorReport(
  people: Array<{
    login: string;
    avatarUrl: string;
    htmlUrl: string;
    contributions: number;
    type?: string;
  }>,
  commits: Array<{ login: string | null; name: string | null; message: string; date: string | null }>,
  now: Date = new Date(),
): ContributorReport {
  const byLogin = new Map<string, Array<{ message: string; date: string | null }>>();

  for (const commit of commits) {
    const key = (commit.login ?? commit.name ?? "").trim().toLowerCase();
    if (!key) continue;
    const entry = byLogin.get(key) ?? [];
    entry.push({ message: commit.message, date: commit.date });
    byLogin.set(key, entry);
  }

  // Bot accounts (Dependabot, GitHub Actions, ...) are automation, not people:
  // they are excluded from the contributor list and from the commit totals.
  const humanPeople = people.filter(
    (person) => !isBotLogin(person.login, person.type),
  );

  const totalCommits =
    humanPeople.reduce((sum, person) => sum + person.contributions, 0) || 1;

  const contributors = humanPeople
    .map((person) => {
      const history = byLogin.get(person.login.toLowerCase()) ?? [];
      const dates = history
        .map((commit) => commit.date)
        .filter((date): date is string => Boolean(date))
        .sort();
      // Contributors outside the recent commit sample keep empty lists; the
      // page says so instead of guessing what they worked on.
      const features = inferFeatures(history.map((commit) => commit.message));
      const recentWork = history
        .slice()
        .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
        .map((commit) => commit.message.split("\n")[0].trim())
        .filter(Boolean)
        .slice(0, 3)
        .map((subject) => (subject.length > 90 ? `${subject.slice(0, 87)}…` : subject));
      const share = person.contributions / totalCommits;
      const isBot = isBotLogin(person.login, person.type);

      return {
        login: person.login,
        avatarUrl: person.avatarUrl,
        htmlUrl: person.htmlUrl,
        commits: person.contributions,
        share,
        role: inferRole({ login: person.login, share, features, isBot }),
        features,
        recentWork,
        firstCommitAt: dates[0] ?? null,
        lastCommitAt: dates[dates.length - 1] ?? null,
        isBot,
      } satisfies ContributorProfile;
    })
    .sort((a, b) => b.commits - a.commits);

  return {
    available: humanPeople.length > 0,
    contributors,
    totalCommits: humanPeople.reduce((sum, person) => sum + person.contributions, 0),
    fetchedAt: now.toISOString(),
  };
}

/** Fetch the live contributor report from GitHub. */
async function fetchContributorReport(): Promise<ContributorReport> {
  const [people, commits] = await Promise.all([
    github<GitHubContributor[]>(`/repos/${REPO_OWNER}/${REPO_NAME}/contributors?per_page=100`),
    github<GitHubCommit[]>(`/repos/${REPO_OWNER}/${REPO_NAME}/commits?per_page=${COMMIT_SAMPLE}`),
  ]);

  return buildContributorReport(
    people
      .filter((person) => person && person.login)
      .map((person) => ({
        login: person.login,
        avatarUrl: person.avatar_url,
        htmlUrl: person.html_url,
        contributions: person.contributions ?? 0,
        type: person.type,
      })),
    commits.map((commit) => ({
      login: commit.author?.login ?? null,
      name: commit.commit?.author?.name ?? null,
      message: commit.commit?.message ?? "",
      date: commit.commit?.author?.date ?? null,
    })),
  );
}

/**
 * A successful report is cached for an hour in the Next.js data cache and
 * tagged so it can be refreshed on demand. `fetchedAt` is the time the cached
 * report was built, not the time it was served, which is what the page shows
 * next to "Auto-fetched from GitHub".
 */
const cachedContributorReport = unstable_cache(
  fetchContributorReport,
  ["contributor-report", REPO_OWNER, REPO_NAME],
  { revalidate: REVALIDATE_SECONDS, tags: ["contributors"] },
);

/**
 * The report the page renders. A failed GitHub fetch falls back to the
 * unavailable state for this request only; it is not cached, so a short
 * outage heals on the next request instead of pinning "unavailable" on the
 * page until the cache expires.
 */
export async function getContributors(): Promise<ContributorReport> {
  try {
    return await cachedContributorReport();
  } catch (error) {
    if (error instanceof ContributorsFetchError) return buildContributorReport([], []);
    throw error;
  }
}

export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const ISSUES_URL = `${REPO_URL}/issues`;
export const GOOD_FIRST_ISSUES_URL = `${REPO_URL}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`;
export const FORK_URL = `${REPO_URL}/fork`;
export const NEW_ISSUE_URL = `${REPO_URL}/issues/new`;
