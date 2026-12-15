/**
 * Normalise a gift amount typed by a donor into the plain number a wallet app
 * takes. Commas, spaces, a leading "Rs" or "रु" and Nepali digits are accepted.
 * An empty entry, zero, a decimal or any other text gives null, so the caller
 * can show a message and copy nothing.
 */
const NEPALI_DIGITS = "०१२३४५६७८९";

export function normalizeCustomAmount(input: string): string | null {
  let text = input
    .trim()
    .replace(/^(?:rs\.?|रु\.?)\s*/i, "")
    .replace(/[,\s]/g, "");
  text = [...text]
    .map((char) => {
      const index = NEPALI_DIGITS.indexOf(char);
      return index >= 0 ? String(index) : char;
    })
    .join("");
  if (!/^\d+$/.test(text)) return null;
  const digits = text.replace(/^0+/, "");
  return digits === "" ? null : digits;
}
