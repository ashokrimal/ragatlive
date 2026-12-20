export const DONOR_PROOF_MAX_BYTES = 1024 * 1024;
export const DONOR_PROOF_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

export function validateDonorProof(type: string, size: number): string | null {
  if (!DONOR_PROOF_TYPES.includes(type as (typeof DONOR_PROOF_TYPES)[number])) {
    return "Proof must be a JPG, PNG, WebP or PDF file.";
  }
  if (size <= 0) return "The file is empty.";
  if (size > DONOR_PROOF_MAX_BYTES) return "The file must be 1 MB or smaller.";
  return null;
}
