/** Format a phone number so it is easy to read on the page. */
export function formatPhoneDisplay(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("977") && digits.length === 13) {
    return `+977 ${digits.slice(3, 5)}-${digits.slice(5, 9)}-${digits.slice(9)}`;
  }
  if (digits.startsWith("1") && digits.length === 11) {
    return `+1 ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `+${digits.slice(0, 2)} ${digits.slice(2, 6)} ${digits.slice(6)}`;
  }
  return `+${digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`;
}

/**
 * The example text stays the same. A formatted phone number inside it is
 * copied as plain digits without spaces or dashes.
 */
export function plainExampleText(text: string): string {
  return text.replace(/\+\d[\d\s-]{5,}\d/g, (match) => {
    const digits = match.replace(/\D/g, "");
    return `+${digits}`;
  });
}
