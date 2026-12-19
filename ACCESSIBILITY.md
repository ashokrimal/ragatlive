# Accessibility

RagatLive is used in an emergency. A person may open it at a hospital gate, on a
low-cost phone, on a slow 3G connection, while stressed and in a hurry. Some
users read Nepali better than English. Some use a screen reader or a keyboard
only. The interface must work for them.

This page states what the project does today, what it does not do yet, and the
rules for anyone who changes the interface.

## Target standard

The project aims at **WCAG 2.2 level AA**. This is a target, not a certificate.
No independent audit has been done. The "Known gaps" section lists the parts
that need work.

## What the project does today

| Area | Current behaviour | Where |
| --- | --- | --- |
| Language | English and Nepali. A picker in the footer changes the whole page. The choice is saved in the browser. | `src/shared/i18n/`, `src/components/LanguageToggle.tsx` |
| Page language | `<html lang>` matches the chosen language. The provider also sets `<html dir>` for right-to-left languages. | `src/components/LanguageProvider.tsx`, `src/app/layout.tsx` |
| Keyboard | A skip link is the first focusable element and jumps to main content. Focus outline is always visible. Single-key shortcuts exist and are listed in the `?` dialog. | `src/components/SkipLink.tsx`, `src/app/globals.css`, `src/components/GlobalShortcuts.tsx` |
| Forms | Inputs have labels. Search and filter fields use visually hidden labels. Errors are shown as text, not only as colour. | `src/components/`, `src/app/` |
| Status messages | Toasts use `aria-live="polite"` so a screen reader announces them. | `src/components/Toast.tsx` |
| Touch targets | Standalone links, buttons and selects are at least 44 px high. Icon-only buttons are 44×44 px. Main buttons use 48 px. Links inside a sentence stay compact (WCAG 2.5.8 exception). | `src/components/`, `src/app/` |
| Contrast | Text and placeholders pass 4.5:1 (3:1 for large text) on the nine public pages. Form fields, outline buttons and other controls use a border with at least 3:1 (`--color-line-strong`). | `src/app/globals.css`, `src/components/` |
| Reflow | The nine public pages need no horizontal scroll at 320 px width or at a 640 px layout width (200% zoom on a 1280 px screen). Long cards, text and commit lists wrap instead of being cut off. | `src/app/`, `src/components/` |
| Low bandwidth | No account, small pages, installable PWA and an offline page. | `public/manifest.webmanifest`, `public/sw.js` |
| Text over images | Icons that carry meaning have an accessible name or `aria-hidden` when decorative. Icon-only controls also include a hidden text label. | Components under `src/components/` |
| Voice input | The request form has a "Speak request" button with a visible text label. It uses the browser Speech Recognition API in English or Nepali, fills the form with the shared WhatsApp parser, and announces the result in a live region. Filled fields are shown in a read-back summary that the user must confirm or edit before posting. The donor form has "Speak details" voice input and a "Read details aloud" button that reads the entered details with the browser speech synthesizer and a live status message. If the browser has no speech support, it shows a clear message and the user can still type. | `src/components/VoiceButton.tsx`, `src/features/voice/`, `src/components/RequestForm.tsx`, `src/components/DonorForm.tsx` |
| Voice alerts | Donors who opt in can get an automated voice call (IVR) for a matching request and press 1 to offer or 2 to decline. This needs Twilio credentials. | `src/server/voice.ts`, `src/app/api/voice/ivr/route.ts` |
| Motion | No essential action depends on animation. Animations and smooth scrolling follow the operating system's reduce-motion setting. | `src/app/globals.css`, `src/components/MotionProvider.tsx` |
| User settings | A header button opens accessibility settings for reduced motion, high contrast, and larger text. On phones, the button is in the header menu. The choice is saved in the browser and applied on every page. | `src/components/AccessibilityProvider.tsx`, `src/components/AccessibilitySettings.tsx`, `src/components/SiteHeader.tsx`, `src/app/globals.css` |
| Names in the certificate | A Devanagari donor name or place prints with an embedded Noto Sans Devanagari font (SIL OFL). Latin names stay on Helvetica. | `src/server/certificate.ts`, `public/fonts/` |
| Automated check | `npm test` runs axe-core with the WCAG 2.2 A/AA rules on the ten public pages, a live request-status page (`/r/<code>`), `/admin/login` and the signed-in admin pages. Colour contrast is not covered. | `tests/a11y.test.ts` |

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `n` | New request |
| `/` | Focus the board search |
| `d` | Donor page |
| `h` | Home |
| `w` | Bot channels |
| `l` | Next language |
| `?` | Shortcut help |
| `Esc` | Close the open dialog |

Shortcuts are off while the user types in a field. The footer shortcuts button and the `/` search hint show only on screens at least `sm` wide with a fine pointer. They stay hidden on phones, but the shortcuts still work with a hardware keyboard.

## Known gaps

These are real limits. Do not describe the project as fully accessible until
they are fixed and checked.

- **No screen-reader audit.** The team has not recorded a full pass with NVDA,
  VoiceOver or TalkBack. Chromium checks on 2026-12-19 covered the page title,
  headings, form labels, live regions, language switch and dialog focus, but
  they do not replace a screen-reader pass. Use the manual device checklist
  below. Issue #629 still needs a real screen reader to close.
- **Manual zoom pass.** Layout is checked at 320 px and 640 px width in Chromium
  for public, request-status and admin pages. A person has not yet done a
  manual 200% browser-zoom pass on a real device. Issues #630 and #631 still
  need a real device to close.
- **Contrast over gradients and images.** Automated checks cover the fixed
  colour tokens, and axe covers rendered text labels. Chromium pixel sampling on
  2026-12-19 checked all text in the home spotlight card, the active, fulfilled
  and cancelled status banners, the contributors and support hero grids, and
  the high-contrast border, focus ring and muted text. The expired banner is
  solid `#43383b` with white text (11.25:1 by the WCAG formula). Other photos
  and gradients still need the manual check below. Issue #631 still needs a real
  contrast picker to close.
- **Voice input depends on the browser.** The request form voice button needs a
  browser with the Speech Recognition API and microphone permission. Other
  browsers show a message and keep the typed form. Live voice recognition and
  IVR calls have not been tested with real devices in this workspace.

## Rules for contributors

Any change to a page, form or component must follow these rules.

1. **Use a real element.** Use `button` for actions, `a` for links, and `label`
   for inputs. Do not put a click handler on a `div`.
2. **Give every control a name.** Visible text is best. If the design hides the
   text, use `sr-only` (see `src/components/LiveBoard.tsx`).
3. **Keep focus visible.** Do not remove the outline. The global
   `:focus-visible` rule in `src/app/globals.css` must stay.
4. **Do not use colour alone.** Add text or an icon. Status must be readable in
   greyscale.
5. **Use the dictionaries.** Every user-facing string goes in
   `src/shared/i18n/locales/`. See [docs/adding-a-language.md](docs/adding-a-language.md).
6. **Respect direction.** Use logical spacing (`ms-*`, `me-*`, `ps-*`, `pe-*`)
   so right-to-left languages work.
7. **Announce async results.** Use a live region for a result the user cannot
   see, such as a toast or an inline status.
8. **Keep targets big.** Use at least `min-h-11` (44 px) for every standalone
   link, button or select, and `h-11 w-11` for an icon-only button. A link that
   sits inside a sentence may stay compact, because WCAG 2.5.8 exempts it.
9. **Test with the keyboard.** Tab through the page. You must reach every
   control, see the focus ring, and leave every dialog with `Esc`.
10. **Test at 200% zoom and 320 px width.** No content may be cut off or
    overlap.
11. **Do not bypass reduced motion.** Global CSS removes animation and smooth
    scrolling when the system asks for less motion, and `MotionProvider` tells
    framer-motion to skip transform animations. Use the shared `Reveal` /
    `motion` components; do not add raw CSS animations outside the global rule.
12. **Write clear errors.** Say what is wrong and how to fix it. Do not blame
    the user.
13. **Keep contrast at AA.** Normal text needs 4.5:1. Large text, icons and
    control borders need 3:1. Use `--color-line` for dividers only and
    `--color-line-strong` for the border of a control.

### Pull request checklist

- [ ] Every control has a label or accessible name.
- [ ] Keyboard only: all actions work, focus is visible.
- [ ] Text and background pass contrast; status is not colour-only.
- [ ] Standalone links, buttons and icon buttons are at least 44 px (44×44 for icon-only).
- [ ] Page works at 200% zoom and 320 px width.
- [ ] New text exists in English and Nepali.
- [ ] Async results are announced.
- [ ] New motion respects `prefers-reduced-motion`.
- [ ] The skip link is the first focusable element and reaches the page main.

## How to test

### Keyboard only

1. Reload the page.
2. Press `Tab` once. The skip link must appear. Press `Enter` and focus must move
   into the page's main content.
3. Press `Tab` from the top. Check that every link, button, field and picker is
   reachable and shows a focus ring.
3. Open a dialog, then press `Esc`. Focus must return to the control that opened
   it.
4. Try the shortcuts in the table above. They must not fire while you type.

### Screen reader

Use NVDA on Windows, VoiceOver on macOS or iOS, or TalkBack on Android. Check:

- the page title and main heading are read;
- form labels and error text are read;
- a toast is announced once;
- the language picker changes the reading voice after the switch.

### Slow connection and small screen

1. In the browser dev tools, set the network to Slow 3G.
2. Set the width to 320 px.
3. Check that the request form, the board and the language picker still work.

### Manual device checklist

Use a real phone or computer. Run this checklist after a visual change. Write the device, browser, assistive tool and date in the table below.

**Screen reader** (NVDA, VoiceOver or TalkBack)

- [ ] Home: the page title, main heading, live board cards, filters and language picker are read in a useful order.
- [ ] Request form: every label, hint and error text is read. The submit result is announced.
- [ ] Request-status page (`/r/<code>`): the status, contact state and action buttons are read. A changed status is announced.
- [ ] Donor page: labels, eligibility errors and the read-aloud button are read.
- [ ] Admin pages (`/admin/login`, `/admin/alerts`, `/admin/deliveries`, `/admin/analytics`, `/admin/hospitals`, `/admin/moderation`, `/admin/ops`): page title, heading order, form labels, table headers, status messages and dialog focus are read.
- [ ] After switching to Nepali, the reading voice and language change.

**200% zoom**

- [ ] Desktop browser at 200% zoom (1280 px screen becomes 640 px layout width): the home board, request form and status page need no sideways scroll except wide tables.
- [ ] Request-status page: cards, buttons and the share area wrap without cut-off text.
- [ ] Admin pages: tables scroll inside their box. Forms and buttons stay usable and no control is cut off.
- [ ] Phone at 320 px width: the same pages stay usable with no overlapping text.

**Contrast over gradients and images**

- [ ] Home hero and spotlight card: white text over the dark gradient and image overlay is easy to read.
- [ ] Status banners and coloured badges: text passes 4.5:1 on their gradient ends (3:1 for large text).
- [ ] High-contrast setting: borders, focus ring and muted text are still clear.

**Record a result**

| Device and date | Browser and tool | Pages checked | Result and issue |
| --- | --- | --- | --- |
| Chromium (Playwright) in the cloud workspace, 2026-12-19 — not a real phone or screen reader | Chromium in Playwright; axe-core 4.10.2 in the browser with `color-contrast` on; screenshot pixel contrast sampling | Public pages, `/support`, `/r/<code>`, `/admin/login`, `/admin/alerts`, `/admin/deliveries`, `/admin/analytics`, `/admin/hospitals`, `/admin/moderation`, `/admin/ops`; widths 1440 px, 640 px (200% zoom on a 1280 px desktop), 390 px and 320 px; English and Nepali | Keyboard: skip link reaches `main`; settings, shortcuts and mobile-menu dialogs move focus inside, keep Tab inside and return focus to the trigger (#640); settings dialog stays in viewport and its close button works at 1440 px and 390 px (#642). Language picker changes `<html lang>` to `ne` and the page copy. Same-page axe with contrast on: 0 violations on checked public, status and admin pages after animations settle; `/support` label-in-name mismatch fixed in #640. 320 px overflow fixed in #638 and #639. Contrast: home spotlight text 4.89–18.65:1 (worst `Urgent dispatch` 4.89:1; was 3.75:1 before #640); status banner text active 5.05–12.89:1, fulfilled 5.93–10.14:1, cancelled 15.22–19.26:1; expired solid `#43383b` vs white 11.25:1 by formula; contributors 7.34:1; support 10.22:1. High contrast: saved preferences survive reload (#643); muted text on paper 11.89:1, control border on white 21:1, keyboard focus ring on white 5.74:1 with a solid visible outline. **Still needed:** real NVDA/VoiceOver/TalkBack pass for #629; real phone/200% zoom check for #630; real contrast picker check for #631. Do not close these issues on this row alone. |

### Automated colour check

`npm test` also checks the fixed colour tokens in `src/app/globals.css` with the
WCAG contrast formula: text on paper, white and blush; white on filled buttons;
the hero grid gradient worst case; focus outline; borders; and high-contrast
overrides. This is in `tests/a11y-contrast.test.ts`. Text over photos and other
images still needs the manual check above.

### Automated tools

`npm test` runs axe-core on `/`, `/request`, `/donor`, `/donors`, `/bots`,
`/whatsapp`, `/contributors`, `/privacy-policy` and `/terms-of-service`. It
starts a local Next dev server and reads the server-rendered HTML, so no
browser download is needed. A violation fails the test with the rule name and
the element.

To run the same check against a running site:

```bash
A11Y_BASE_URL=https://ragatlive.vercel.app npm test
```

Colour contrast is disabled in this check because jsdom has no layout or
canvas. Check it by hand or with:

- Lighthouse accessibility audit in Chrome dev tools.
- axe DevTools browser extension.
- `npx @axe-core/cli <url>` for a quick scan.

## Reporting an accessibility problem

Open an issue at
<https://github.com/ashokrimal/ragatlive/issues> and add the label
`accessibility` if it exists. Include:

- the page and the step;
- what you expected;
- what happened;
- your browser, device and assistive technology;
- a screenshot or recording when it helps.

Do not include a real patient or donor phone number in a public issue. Report a
security problem through [SECURITY.md](SECURITY.md), not a public issue.

## Related documents

- [CONTRIBUTING.md](CONTRIBUTING.md) — setup and checks.
- [docs/adding-a-language.md](docs/adding-a-language.md) — add or fix a language.
- [docs/extending-features.md](docs/extending-features.md) — add a page or
  feature.

---

Last reviewed: 2026-12-19
