import { getActiveCountryPack } from "@/data/countries";
import { listRequests } from "@/server/db";
import { REPO_URL } from "@/shared/contributors";
import { DEFAULT_FILTERS } from "@/shared/request-filters";

/**
 * Website questions that every bot channel can answer.
 *
 * WhatsApp, Telegram and Discord all reach this module through
 * `handleIncomingMessage`, so the same word gives the same reply and the same
 * links on every channel. The words are handled before the request and donor
 * intents, so "SUPPORT" or "BOARD" is never read as a blood request.
 */

export type SiteCommand =
  | { kind: "contributors" }
  | { kind: "contribute" }
  | { kind: "support" }
  | { kind: "site" }
  | { kind: "board"; district?: string };

export function parseSiteCommand(raw: string): SiteCommand | null {
  const text = raw
    .trim()
    .replace(/^\/+/, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
  if (/^(contributors?|credits|team)$/.test(text)) {
    return { kind: "contributors" };
  }
  if (
    /^(contribute|how (to|can i) contribute|how can i help|how to help|volunteer|help out)$/.test(
      text,
    )
  ) {
    return { kind: "contribute" };
  }
  if (/^(support|sponsor|support the project|fund)$/.test(text)) {
    return { kind: "support" };
  }
  if (/^(site|website|links|about)$/.test(text)) {
    return { kind: "site" };
  }
  const board = text.match(/^(?:board|live|live requests?|requests)(?:\s+(.+))?$/);
  if (board) {
    return { kind: "board", district: board[1]?.trim() || undefined };
  }
  return null;
}

function siteLinks(origin: string) {
  const base = origin.replace(/\/+$/, "");
  return {
    board: `${base}/`,
    post: `${base}/request`,
    donor: `${base}/donor`,
    directory: `${base}/donors`,
    bloodBanks: `${base}/blood-banks`,
    contributors: `${base}/contributors`,
    support: `${base}/support`,
    poster: `${base}/sponsor-poster`,
    bots: `${base}/bots`,
  };
}

/**
 * Answer a website question, or return null when the text is not one of these
 * commands so the caller can carry on to a request or donor flow.
 */
export async function answerSiteCommand(
  raw: string,
  isNe: boolean,
  origin: string,
): Promise<string[] | null> {
  const command = parseSiteCommand(raw);
  if (!command) return null;
  const url = siteLinks(origin);

  if (command.kind === "contributors") {
    return [
      isNe
        ? [
            "👥 *सहयोगीहरू* — RagatLive बनाउने मान्छेहरू, GitHub बाट सिधै:",
            url.contributors,
            "",
            "साथ दिन चाहनुहुन्छ? *CONTRIBUTE* पठाउनुहोस्।",
          ].join("\n")
        : [
            "👥 *Contributors* — the people who built RagatLive, read live from GitHub:",
            url.contributors,
            "",
            "Want to join them? Send *CONTRIBUTE*.",
          ].join("\n"),
    ];
  }

  if (command.kind === "contribute") {
    const issues = `${REPO_URL}/issues?q=label%3A%22good+first+issue%22`;
    const volunteer = `${REPO_URL}/issues/new?template=volunteer.yml`;
    const language = `${REPO_URL}/blob/main/docs/adding-a-language.md`;
    return [
      isNe
        ? [
            "🤝 *कसरी सहयोग गर्ने* — पैसा चाहिँदैन।",
            `• सहयोगी र मार्गदर्शन: ${url.contributors}`,
            `• सुरु गर्न मिल्ने समस्या (good first issue): ${issues}`,
            `• स्वयंसेवक फारम: ${volunteer}`,
            `• नयाँ भाषा थप्न: ${language}`,
            `• लिंक सेयर गरेर: ${url.board}`,
          ].join("\n")
        : [
            "🤝 *How to contribute* — no money needed.",
            `• Contributors and guides: ${url.contributors}`,
            `• Good first issues: ${issues}`,
            `• Volunteer form: ${volunteer}`,
            `• Add a language: ${language}`,
            `• Spread the word: share ${url.board}`,
          ].join("\n"),
    ];
  }

  if (command.kind === "support") {
    return [
      isNe
        ? [
            "❤️ *RagatLive लाई सहयोग* — यो निःशुल्क र खुला स्रोत छ। पैसा होस्टिङ, सन्देश र डोमेनमा जान्छ।",
            `• नेपालभित्र सिधै भुक्तानी (eSewa, Khalti, connectIPS, Global IME Bank): ${url.support}`,
            "• GitHub Sponsors र Ko-fi पनि उही पृष्ठमा छन्।",
            `• पसल वा शिविरका लागि पोस्टर प्रिन्ट: ${url.poster}`,
            "",
            "पैसा छैन? अर्को तरिकाले सघाउन *CONTRIBUTE* पठाउनुहोस्।",
          ].join("\n")
        : [
            "❤️ *Support RagatLive* — it is free and open source. Money pays for hosting, messages and the domain.",
            `• Direct payment inside Nepal (eSewa, Khalti, connectIPS, Global IME Bank): ${url.support}`,
            "• GitHub Sponsors and Ko-fi are on the same page.",
            `• Print a poster for a shop or camp: ${url.poster}`,
            "",
            "No money? Send *CONTRIBUTE* to help another way.",
          ].join("\n"),
    ];
  }

  if (command.kind === "site") {
    const rows = isNe
      ? [
          ["लाइभ रगत अनुरोध", url.board],
          ["अनुरोध पोस्ट गर्न", url.post],
          ["रक्तदाता बन्न", url.donor],
          ["रक्तदाता सूची", url.directory],
          ["रक्त बैंक", url.bloodBanks],
          ["सहयोगीहरू", url.contributors],
          ["परियोजनामा सहयोग", url.support],
          ["बोट मार्गदर्शन", url.bots],
        ]
      : [
          ["Live blood requests", url.board],
          ["Post a request", url.post],
          ["Become a donor", url.donor],
          ["Donor directory", url.directory],
          ["Blood banks", url.bloodBanks],
          ["Contributors", url.contributors],
          ["Support the project", url.support],
          ["Bot guides", url.bots],
        ];
    return [
      [
        isNe ? "🌐 *RagatLive वेबसाइट*" : "🌐 *RagatLive website*",
        ...rows.map(([label, href]) => `• ${label}: ${href}`),
      ].join("\n"),
    ];
  }

  // Live board, with an optional district filter.
  const country = getActiveCountryPack();
  let district: string | undefined;
  if (command.district) {
    const wanted = command.district.toLowerCase();
    district = country.districts.find(
      (item) => item.name.toLowerCase() === wanted,
    )?.name;
    if (!district) {
      return [
        isNe
          ? [
              `"${command.district}" नामको जिल्ला भेटिएन।`,
              `जिल्लाको नाम ठ्याक्कै लेख्नुहोस्, जस्तै BOARD Kathmandu। पूरै बोर्ड: ${url.board}`,
            ].join("\n")
          : [
              `No district named "${command.district}".`,
              `Write the district name as it is on the site, for example BOARD Kathmandu. Full board: ${url.board}`,
            ].join("\n"),
      ];
    }
  }

  const page = await listRequests({
    ...DEFAULT_FILTERS,
    status: "ACTIVE",
    district,
    limit: 5,
    offset: 0,
  });
  const header = isNe
    ? `🩸 *लाइभ अनुरोध*${district ? ` — ${district}` : ""}`
    : `🩸 *Live requests*${district ? ` — ${district}` : ""}`;

  if (page.requests.length === 0) {
    return [
      [
        header,
        isNe
          ? `अहिले कुनै सक्रिय अनुरोध छैन। पूरै बोर्ड: ${url.board}`
          : `No live requests right now. Open the board: ${url.board}`,
      ].join("\n"),
    ];
  }

  const lines = page.requests.map((request) => {
    const units = isNe
      ? `${request.unitsNeeded} युनिट`
      : `${request.unitsNeeded} unit${request.unitsNeeded === 1 ? "" : "s"}`;
    return [
      `• *${request.shortCode}* — ${request.bloodGroup} · ${units} · ${request.hospitalName}, ${request.city} · ${request.urgency}`,
      `  ${url.board.replace(/\/$/, "")}/r/${request.shortCode}`,
    ].join("\n");
  });

  const footer =
    page.total > page.requests.length
      ? isNe
        ? `जम्मा ${page.total} मध्ये ${page.requests.length} देखाइयो। पूरै बोर्ड: ${url.board}`
        : `Showing ${page.requests.length} of ${page.total}. Full board: ${url.board}`
      : isNe
        ? `पूरै बोर्ड: ${url.board}`
        : `Full board: ${url.board}`;

  return [[header, ...lines, "", footer].join("\n")];
}
