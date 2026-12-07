/**
 * Two-language copy for the surfaces a person at a hospital gate actually
 * uses: the post form, the board cards, the donor form, validation errors and
 * the assistant.
 *
 * This is deliberately not an i18n framework. It is one plain object per
 * language, shipped inside the client bundle (about 6 KB gzipped for the whole
 * page), with no detector, no loader and no request — the site has to stay
 * usable on 3G. Adding a language means adding one more object here.
 */

export type Lang = "en" | "ne";
