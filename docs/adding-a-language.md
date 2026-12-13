# Adding a language

The interface can show more than one language. English and Nepali exist today.
This page shows how to add another one, for example Hindi (`hi`) or Maithili
(`mai`).

You do not need to change components. The picker, the stored choice and the
`<html lang>` attribute all read one registry.

## What a language covers

| Layer | Covered by this guide? |
| --- | --- |
| Buttons, labels, headings, errors in the web interface | Yes |
| Relative times ("5 min ago") | Yes |
| Server error messages shown in forms | Optional, see below |
| WhatsApp, Telegram and Discord message parsing | No. That is a separate parser. See [extending-features.md](extending-features.md#add-a-chat-language-to-the-parser). |

## Files you touch

| File | Change |
| --- | --- |
| `src/shared/i18n/languages.ts` | Add one entry to `LANGUAGES`. |
| `src/shared/i18n/locales/<code>.ts` | New file. Copy `en.ts` and translate the values. |
| `src/shared/i18n/locales/index.ts` | Import the new dictionary and add it to `localeSources`. |

That is all. The picker in the footer, the `l` keyboard shortcut and the
browser-language detection use the registry, so they pick up the new language
automatically.

## Step by step

### 1. Copy the English dictionary

```bash
cp src/shared/i18n/locales/en.ts src/shared/i18n/locales/hi.ts
```

Open the new file and change the export name:

```ts
import type { PartialDict } from "./en";

export const hi: PartialDict = {
  // ...translated keys; missing keys fall back to English
};
```

You may start with a partial file. Do not rename keys, and do not add keys that
English does not have. Missing keys fall back to English at runtime, and
`npm run i18n:pending` lists them.

### 2. Translate the values

- Translate only the text on the right side of the colon.
- Keep placeholders such as `{n}`, `{name}` and `{district}` exactly as they
  are. You may move them inside the sentence.
- Keep command words in English: `DONE`, `PAUSE`, `AVAILABLE`, `DONATED`,
  `PUBLIC ON`, `SCHEDULE`. Users type these to the bots.
- Keep brand names: RagatLive, WhatsApp, Telegram, Discord.
- Keep numbers in the script the readers expect. Nepali uses Devanagari digits
  in some places; follow the existing `ne.ts` style.
- Do not translate code, URLs or file paths.

### 3. Register the language

In `src/shared/i18n/languages.ts`, add one entry:

```ts
export const LANGUAGES = [
  { code: "en", label: "English", nativeLabel: "English", dir: "ltr" },
  { code: "ne", label: "Nepali", nativeLabel: "नेपाली", dir: "ltr" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी", dir: "ltr" },
] as const satisfies readonly LanguageMeta[];
```

- `code` is the lowercase BCP 47 primary tag. It becomes the `Lang` type.
- `label` is the English name. Use it in docs and admin lists.
- `nativeLabel` is the name in the language itself. The picker shows this.
- `dir` is `"ltr"` or `"rtl"`. The provider sets `<html dir>` from it.

### 4. Add the dictionary to the registry

In `src/shared/i18n/locales/index.ts`:

```ts
import { hi } from "./hi";

export const localeSources: Record<Lang, PartialDict> = { en, ne, hi };
```

The `dictionaries` map is built from `localeSources` and fills every missing
key from English. TypeScript fails if a language in `LANGUAGES` has no source
entry here.

### 5. Run the checks

```bash
npm run typecheck
npm test
npm run build
```

`tests/i18n.test.ts` checks that:

- every registered language has a dictionary;
- a language has no keys that English does not have;
- missing keys fall back to English;
- no value is empty;
- placeholders such as `{n}` match English;
- relative times work in every language.

Missing keys are allowed. They are listed by `npm run i18n:pending` and tracked
in a `translation` issue. Translation can land in a later pull request.

### 6. Look at the page

Start the app with `npm run dev`, open the footer and choose the new language.
Check a form, the live board and the `/bots` page. The choice is stored under
`ragatlive.lang` in `localStorage`.

## Right-to-left languages

Set `dir: "rtl"` in the registry. The provider writes
`document.documentElement.dir`, so the browser flips the layout. Check the
header, the forms and the cards. Some spacing utilities assume left-to-right;
fix them with logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`) when you find
a problem.

## Server error messages (optional)

Forms show errors that come from API routes. `translateServerMessage()` in
`src/shared/i18n/ui.ts` maps known English messages to a translation. Add a
table for the new language when you want translated errors:

```ts
const SERVER_TRANSLATIONS: Partial<Record<Lang, Array<[RegExp, string]>>> = {
  ne: [/* ... */],
  hi: [[/Choose a valid blood group/i, "मान्य रक्त समूह चुनें।"]],
};
```

If a language has no table, the English message is shown. That is safe.

## English-only changes

A contributor does not need to speak Nepali to fix code. This is the normal
flow:

1. Add or change the English text in `src/shared/i18n/locales/en.ts`.
2. Use the key in the component or route. Do not hard-code English.
3. Leave Nepali out if the contributor cannot write it. The site shows English
   for that key.
4. Run `npm run i18n:pending`. The `Pending translations` workflow creates or
   updates one issue with the `translation` label after the change reaches
   `main`.
5. A translator fills `ne.ts` in a separate pull request.

Translation is separate work. It must not block a correct code pull request.
Hard-coded English is different: that is a code problem, because a translator
cannot fix it from the locale file.

## Checklist

- [ ] New file `src/shared/i18n/locales/<code>.ts` with the translated keys.
- [ ] Entry added to `LANGUAGES` with code, labels and direction.
- [ ] Import and entry added to `localeSources`.
- [ ] Placeholders and command words unchanged.
- [ ] `npm run typecheck`, `npm test`, `npm run build` pass.
- [ ] Footer picker shows the language and the page switches.
- [ ] A native speaker reviewed the text.

## Common mistakes

| Mistake | Result |
| --- | --- |
| Deleting a key | The key falls back to English until it is translated. |
| Renaming a key | The old key is treated as missing and the new key is rejected. |
| Translating `{n}` | Placeholder test fails; the number does not appear. |
| Translating `DONE` | Users cannot close a request with the command. |
| Adding a language to `LANGUAGES` only | TypeScript error: `dictionaries` is missing the code. |
| Forgetting `dir` | TypeScript error; the entry must match `LanguageMeta`. |

---

Last reviewed: 2026-12-12
