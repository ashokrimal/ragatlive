# Adding a country

Districts, cities, phone formats and the default language are not built into
the app. They live in a country pack under `src/data/countries/<code>/`.
Nepal (`np`) is the first pack and the default; India (`in`) is a starter
second pack. This page shows how to add another country without touching
core logic.

You do not need to change pages, forms, parsers or routes. They all read the
active pack from the registry in `src/data/countries/index.ts`.

## What a pack covers

| Data | Field in the pack |
| --- | --- |
| Provinces / states | `provinces` |
| Districts with cities and hospitals | `districts` |
| Shorthand and city aliases ("ktm", "bangalore") | `aliases` |
| Native-script place names for chat parsers | `placeNames` (optional) |
| Calling code, national length, mobile pattern, example | `phone` |
| Default interface language | `defaultLanguage` |
| Words for district and province/state in lists | `labels` |
| Map bounds, district centres and optional real boundaries | `map` (optional) |
| Hospital and district-centroid coordinates for proximity ranking | `hospitalCoordinates`, `districtCentroids` (optional) |

Not covered here: translated interface text (see
[adding-a-language.md](adding-a-language.md)), bot message wording in a new
language, and seed blood-bank entries in `src/data/blood-banks.ts`. Those
stay separate on purpose.

## Files you touch

| File | Change |
| --- | --- |
| `src/data/countries/<code>/index.ts` | New folder. Copy `np/` or `in/` and replace the data. |
| `src/data/countries/index.ts` | Import the pack and add it to `COUNTRY_PACKS`. |
| `tests/country-pack.test.ts` | Add cases for your districts and phone pattern. |

That is all. The district picker, city picker, request and donor forms,
phone validation, chat parsers, blood-bank directory and analytics filters
read the active pack, so they pick up the new country when it is configured.

## Step by step

### 1. Copy a pack

```bash
cp -r src/data/countries/in src/data/countries/<code>
```

Lowercase two-letter ISO code, for example `lk` for Sri Lanka. Open the new
`index.ts` and change every value. Keep the export shape (`CountryPack` from
`../types`); TypeScript fails when a field is missing.

### 2. Fill in the data

- `code`, `name`, `demonym`: used in messages such as "Enter a valid
  <demonym> mobile number".
- `defaultLanguage`: a code registered in `src/shared/i18n/languages.ts`.
  Add the language first if it does not exist yet.
- `provinces`: every province/state name used by your districts, in display
  order. The picker groups districts under these headings.
- `districts`: name, province, major cities and referral hospitals. Keep
  names exactly as the form stores them; the database stores the district
  name string plus the pack `code`.
- `aliases`: lowercase shorthand and city names a user might type in chat,
  mapped to a district name from your list.
- `placeNames`: optional native-script pairs, for example
  `[["काठमाडौं", "Kathmandu"]]` in the Nepal pack.
- `phone`: calling code without `+`, national digit length, optional trunk
  prefix (`"0"` in Nepal and India), a `nationalPattern` regular expression
  for national digits, a short `placeholderHint` such as `"98XXXXXXXX"`, and
  one full `example` number.
- `labels`: the words the UI uses for district and province/state. There are
  no currency or money fields in a pack.
- `map`, `hospitalCoordinates`, `districtCentroids`: optional geographic
  data. A pack without a map simply shows no map pins; proximity ranking
  falls back to no coordinates for unknown hospitals.
- `map.regions` and `map.viewBox`: optional real administrative boundaries
  already projected into the viewBox units. Nepal reads these from
  `src/data/countries/np/map-geometry.ts`, built from
  [map-of-nepal](https://github.com/opentechcommunity/map-of-nepal)
  (CC BY 4.0). Keep the map attribution link in the UI when you use it.

### 3. Register the pack

In `src/data/countries/index.ts`:

```ts
import { LK_PACK } from "./lk";

export const COUNTRY_PACKS: Record<string, CountryPack> = {
  np: NP_PACK,
  in: IN_PACK,
  lk: LK_PACK,
};
```

Unknown codes fall back to the default pack (`np`), so a typo in
configuration never takes the site down.

### 4. Configure the deployment

Set the pack code in the environment (see `.env.example`):

```bash
NEXT_PUBLIC_COUNTRY_CODE=lk
```

`NEXT_PUBLIC_COUNTRY_CODE` is read by server and browser code. Records
created afterwards store that code in the `country_code` column on
`blood_requests`, `donors`, `verified_hospitals` and `blood_banks`
(migration `0020_country_code.sql`, default `'np'`).

### 5. Run the checks

```bash
npm run typecheck
npm test
```

`tests/country-pack.test.ts` checks that:

- the Nepal pack is unchanged (77 districts, `+977` phone rules);
- a second pack supplies its own districts to the picker filter;
- phone numbers validate and mask under each pack's own rules;
- records created through the memory store carry the pack code.

Add your pack's districts and one valid and one invalid number there.

### 6. Look at the page

Start the app with `npm run dev` and `NEXT_PUBLIC_COUNTRY_CODE` set to your
code. Check the request form, donor form, district picker, city picker and
live board. Switch back to `np` and confirm nothing changed there.

## Checklist

- [ ] New folder `src/data/countries/<code>/index.ts` with every field.
- [ ] Every district's province appears in `provinces`.
- [ ] Phone pattern accepts your example and rejects a wrong-length number.
- [ ] Pack imported and added to `COUNTRY_PACKS`.
- [ ] Map data credited when it comes from an external source.
- [ ] `defaultLanguage` is a registered interface language.
- [ ] Cases added to `tests/country-pack.test.ts`.
- [ ] `npm run typecheck` and `npm test` pass.
- [ ] Forms and pickers checked with the new code and with `np`.

## Common mistakes

| Mistake | Result |
| --- | --- |
| District province not in `provinces` | The district never appears in the picker groups. |
| `nationalPattern` without anchors | Numbers with extra digits pass validation. |
| Forgetting the trunk prefix | `0987...` style numbers are rejected. |
| Registering the pack only in config | Unknown codes fall back to Nepal; check `COUNTRY_PACKS`. |
| Editing a page to add districts | The next pack needs the same edit. Put data in the pack. |

---

Last reviewed: 2026-12-13
