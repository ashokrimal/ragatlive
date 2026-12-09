import "regenerator-runtime/runtime.js";

import { readFile } from "node:fs/promises";
import path from "node:path";

import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/**
 * Donation certificate PDF.
 *
 * Latin text uses the standard Helvetica fonts. A donor name (or place) that
 * contains Devanagari is drawn with an embedded Noto Sans Devanagari font, so a
 * Nepali name prints as written instead of being replaced by "Volunteer donor".
 *
 * `@pdf-lib/fontkit` needs `regenerator-runtime` for its Indic shaper; the
 * import at the top of this file provides it.
 */

const FONT_DIR = path.join(process.cwd(), "public", "fonts");

export interface CertificateDonor {
  id: string;
  name: string;
  bloodGroup: string;
  city: string;
  district: string;
  donationCount?: number;
  lastDonatedAt?: string | null;
}

const fontCache = new Map<string, Buffer>();

async function loadNoto(weight: "Regular" | "Bold"): Promise<Buffer> {
  const cached = fontCache.get(weight);
  if (cached) return cached;
  const bytes = await readFile(
    path.join(FONT_DIR, `NotoSansDevanagari-${weight}.ttf`),
  );
  fontCache.set(weight, bytes);
  return bytes;
}

/** True when the text contains at least one Devanagari code point. */
export function hasDevanagari(value: string): boolean {
  return /[\u0900-\u097F]/.test(value);
}

/** Keep the name as written; use the neutral label only for an empty name. */
export function certificateName(name: string | null | undefined): string {
  const clean = (name ?? "").normalize("NFC").trim();
  return clean || "Volunteer donor";
}

/** Keep only printable ASCII for fields drawn with Helvetica. */
function latinText(value: string, fallback: string): string {
  const latin = (value ?? "")
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return latin || fallback;
}

export async function buildDonorCertificate(
  donor: CertificateDonor,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);

  const page = pdf.addPage([842, 595]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  const name = certificateName(donor.name);
  const nameNeedsFont = hasDevanagari(name);

  const blood = rgb(0.72, 0.11, 0.11);
  const ink = rgb(0.06, 0.09, 0.16);
  const soft = rgb(0.38, 0.42, 0.5);
  const paper = rgb(0.99, 0.98, 0.96);

  page.drawRectangle({ x: 0, y: 0, width: 842, height: 595, color: paper });
  page.drawRectangle({
    x: 24,
    y: 24,
    width: 794,
    height: 547,
    borderColor: blood,
    borderWidth: 3,
  });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: 774,
    height: 527,
    borderColor: rgb(0.85, 0.7, 0.7),
    borderWidth: 1,
  });

  page.drawText("RAGATLIVE", {
    x: 60,
    y: 515,
    size: 14,
    font: bold,
    color: blood,
  });
  page.drawText("Certificate of Blood Donation", {
    x: 60,
    y: 450,
    size: 34,
    font: bold,
    color: ink,
  });
  page.drawText("This certificate recognises", {
    x: 60,
    y: 405,
    size: 13,
    font: regular,
    color: soft,
  });

  if (nameNeedsFont) {
    try {
      const notoBold = await pdf.embedFont(await loadNoto("Bold"), {
        subset: true,
      });
      page.drawText(name, {
        x: 60,
        y: 350,
        size: 40,
        font: notoBold,
        color: blood,
      });
    } catch {
      // The font file is missing or unreadable: use the safe Latin label
      // instead of crashing the request.
      page.drawText(latinText(name, "Volunteer donor"), {
        x: 60,
        y: 350,
        size: 40,
        font: bold,
        color: blood,
      });
    }
  } else {
    page.drawText(latinText(name, "Volunteer donor"), {
      x: 60,
      y: 350,
      size: 40,
      font: bold,
      color: blood,
    });
  }

  // Place line: "O+ donor from Butwal, Rupandehi". Split so a Devanagari place
  // name can use the embedded font while the English label stays in Helvetica.
  const city = (donor.city ?? "").normalize("NFC").trim();
  const district = (donor.district ?? "").normalize("NFC").trim();
  const place =
    district || city
      ? `${city || district}, ${district || "Nepal"}`
      : "Nepal";
  const placeNeedsFont = hasDevanagari(place);
  const prefix = `${donor.bloodGroup} donor from `;

  page.drawText(prefix, {
    x: 60,
    y: 320,
    size: 14,
    font: regular,
    color: ink,
  });

  if (placeNeedsFont) {
    try {
      const notoRegular = await pdf.embedFont(await loadNoto("Regular"), {
        subset: true,
      });
      page.drawText(place, {
        x: 60 + regular.widthOfTextAtSize(prefix, 14),
        y: 320,
        size: 14,
        font: notoRegular,
        color: ink,
      });
    } catch {
      page.drawText(latinText(place, "Nepal"), {
        x: 60 + regular.widthOfTextAtSize(prefix, 14),
        y: 320,
        size: 14,
        font: regular,
        color: ink,
      });
    }
  } else {
    page.drawText(latinText(place, "Nepal"), {
      x: 60 + regular.widthOfTextAtSize(prefix, 14),
      y: 320,
      size: 14,
      font: regular,
      color: ink,
    });
  }

  const donations = donor.donationCount ?? 0;
  const countLine =
    donations > 0
      ? `${donations} recorded donation${donations === 1 ? "" : "s"} through RagatLive`
      : "A recorded blood donation through RagatLive";
  page.drawText(countLine, { x: 60, y: 270, size: 16, font: bold, color: ink });

  if (donor.lastDonatedAt) {
    const date = new Date(donor.lastDonatedAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    page.drawText(`Most recent donation: ${date}`, {
      x: 60,
      y: 245,
      size: 12,
      font: regular,
      color: soft,
    });
  }

  page.drawText("Every donation can save up to three lives. Thank you.", {
    x: 60,
    y: 175,
    size: 13,
    font: regular,
    color: ink,
  });
  page.drawText(
    "Self-reported by the donor. RagatLive does not test blood or confirm a transfusion.",
    { x: 60, y: 110, size: 9, font: regular, color: soft },
  );
  page.drawText(`Certificate ID: RL-${donor.id.slice(0, 8).toUpperCase()}`, {
    x: 60,
    y: 90,
    size: 9,
    font: regular,
    color: soft,
  });
  page.drawText(`Issued: ${new Date().toISOString().slice(0, 10)}`, {
    x: 60,
    y: 76,
    size: 9,
    font: regular,
    color: soft,
  });
  page.drawText("ragatlive", {
    x: 700,
    y: 90,
    size: 12,
    font: bold,
    color: blood,
  });

  return pdf.save();
}
