export * from "./languages";
export * from "./locales";
export * from "./pending";

import { dictionaries, type Dict } from "./locales";
import type { Lang } from "./languages";
import type { BloodComponent } from "@/shared/types";

export function bloodComponentLabel(
  dict: Dict,
  component?: BloodComponent | null,
): string {
  if (component === "PLATELETS") return dict.bloodComponent.platelets;
  if (component === "PLASMA") return dict.bloodComponent.plasma;
  return dict.bloodComponent.wholeBlood;
}

export function fill(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

export function relativeTime(
  lang: Lang,
  iso: string,
  now: number,
  dict?: Dict,
): string {
  const d = dict ?? dictionaries[lang];
  const diff = Math.max(0, now - new Date(iso).getTime());
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return d.time.justNow;
  if (mins < 60)
    return fill(mins === 1 ? d.time.minuteAgo : d.time.minutesAgo, { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24)
    return fill(hours === 1 ? d.time.hourAgo : d.time.hoursAgo, { n: hours });
  const days = Math.floor(hours / 24);
  return fill(days === 1 ? d.time.dayAgo : d.time.daysAgo, { n: days });
}

const SERVER_TRANSLATIONS: Partial<Record<Lang, Array<[RegExp, string]>>> = {
  ne: [
  [/Choose a valid blood group/i, "मान्य रक्त समूह छान्नुहोस्।"],
  [/Choose your blood group/i, "आफ्नो रक्त समूह छान्नुहोस्।"],
  [/Hospital name is required/i, "अस्पतालको नाम आवश्यक छ।"],
  [/Choose a district|Choose your district/i, "जिल्ला छान्नुहोस्।"],
  [/valid Nepali mobile number/i, "मान्य नेपाली मोबाइल नम्बर लेख्नुहोस्।"],
  [/valid email address/i, "मान्य इमेल ठेगाना लेख्नुहोस्।"],
  [/Units must be between/i, "युनिट १ देखि १० बीचमा हुनुपर्छ।"],
  [
    /Choose valid weekly schedule windows/i,
    "मान्य साप्ताहिक समय तालिका छान्नुहोस्।",
  ],
  [/Please fix the highlighted fields/i, "चिन्ह लगाइएका विवरण सच्याउनुहोस्।"],
  [/already has 3 active requests/i, "यो नम्बरबाट पहिले नै ३ सक्रिय अनुरोध छन्।"],
  [
    /already posted an active .* request/i,
    "यो नम्बरबाट पहिले नै सक्रिय अनुरोध पोस्ट भइसक्यो। नयाँ पोस्ट गर्नुअघि पहिलेको अनुरोध पूरा वा रद्द गर्नुहोस्।",
  ],
  [/Too many requests|Too many registrations/i, "धेरै प्रयास भयो — कृपया केही समयपछि फेरि प्रयास गर्नुहोस्।"],
  [/No donor found with that number/i, "यो नम्बरबाट दर्ता भएको रक्तदाता भेटिएन।"],
  [/Enter the number you registered with/i, "दर्ता गर्दा प्रयोग गरेको नम्बर लेख्नुहोस्।"],
  [
    /Verify your phone before you change/i,
    "पहिले आफ्नो फोन नम्बर प्रमाणित गर्नुहोस्।",
  ],
  [/That code is not correct/i, "त्यो कोड मिलेन।"],
  [/That code has expired/i, "कोडको म्याद सकियो। नयाँ कोड पठाउनुहोस्।"],
  [
    /Too many wrong attempts/i,
    "धेरै गलत प्रयास भयो। नयाँ कोड पठाउनुहोस्।",
  ],
],
};

export function translateServerMessage(lang: Lang, message: string): string {
  const table = SERVER_TRANSLATIONS[lang];
  if (!table) return message;
  for (const [pattern, translation] of table) {
    if (pattern.test(message)) return translation;
  }
  return message;
}