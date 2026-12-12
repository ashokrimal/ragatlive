export const RENEWAL_TEMPLATE_VAR = "WHATSAPP_RENEWAL_TEMPLATE";
export const RENEWAL_LANGUAGE_VAR = "WHATSAPP_RENEWAL_TEMPLATE_LANG";
export const DEFAULT_RENEWAL_LANGUAGE = "en";

export interface RenewalTemplateConfig {
  template: string | null;
  language: string;
  /** True only when a template and both Cloud API credentials are present. */
  configured: boolean;
}

export function renewalTemplateConfig(): RenewalTemplateConfig {
  const template = (process.env[RENEWAL_TEMPLATE_VAR] ?? "").trim() || null;
  const language =
    (process.env[RENEWAL_LANGUAGE_VAR] ?? "").trim() ||
    DEFAULT_RENEWAL_LANGUAGE;
  const configured = Boolean(
    template &&
      process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
  return { template, language, configured };
}

/**
 * The approved template must expect three body parameters, in order:
 *   {{1}} request code, {{2}} time left, {{3}} one-time renew link
 */
export function buildRenewalParams(
  shortCode: string,
  timeLeft: string,
  renewUrl: string,
): string[] {
  return [shortCode, timeLeft, renewUrl];
}

export function renewalMessage(
  shortCode: string,
  timeLeft: string,
  renewUrl: string,
): string {
  return [
    `Your blood request ${shortCode} expires in about ${timeLeft}.`,
    `If blood is still needed, renew it for 24 hours here: ${renewUrl}`,
    "",
    "If blood is arranged, reply DONE to close it.",
  ].join("\n");
}
