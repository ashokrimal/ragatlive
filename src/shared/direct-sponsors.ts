/**
 * Direct sponsor options paid inside Nepal. Kept apart from the page component
 * so a test can read the same data and check that each QR image really pays the
 * number the card shows. Drop the QR image at the given path in
 * `public/sponsors/`; until then the card shows a clear placeholder instead of a
 * broken image.
 */
export type DirectSponsor = {
  id: string;
  name: string;
  /** Official brand mark, kept at 96 px in `public/sponsors/icons/`. */
  iconSrc: string;
  /** The card stays out of the page until its QR image is real. */
  hidden?: boolean;
  qrSrc: string;
  /**
   * Small copy of the same code for a phone, where the image never shows wider
   * than 240 px. The browser picks the small file and saves data.
   */
  qrSrcSet?: string;
  width: number;
  height: number;
  /** What the app needs. Tapping the QR copies this. */
  payTo?: string;
  /**
   * Name the pay app shows while a donor confirms. The page prints the same
   * name, so the name in the app and the name on the page agree.
   */
  holder?: string;
  /** Receiving bank, filled only where the owner confirms it. */
  bank?: string;
  accountNumber?: boolean;
  /**
   * connectIPS pays a mobile number that is linked to a bank account, so the
   * card says "Mobile number" instead of "Wallet number" or "Account number".
   */
  mobileNumber?: boolean;
  /**
   * Official site. On a phone the wallet app takes over when it handles this
   * link; otherwise the site opens. No guessed app scheme, because a link the
   * browser does not know replaces the page with an error.
   */
  webUrl?: string;
};

export const DIRECT_SPONSORS: DirectSponsor[] = [
  {
    id: "esewa",
    name: "eSewa",
    iconSrc: "/sponsors/icons/esewa.webp",
    qrSrc: "/sponsors/esewa.webp",
    qrSrcSet: "/sponsors/esewa-480.webp 480w, /sponsors/esewa.webp 720w",
    width: 720,
    height: 1119,
    payTo: "9867597146",
    holder: "Ashok Rimal",
    webUrl: "https://esewa.com.np",
  },
  {
    id: "khalti",
    name: "Khalti",
    iconSrc: "/sponsors/icons/khalti.webp",
    qrSrc: "/sponsors/khalti.webp",
    width: 424,
    height: 673,
    payTo: "9867597146",
    holder: "Ashok Rimal",
    webUrl: "https://khalti.com",
  },
  {
    id: "connectips",
    name: "connectIPS",
    iconSrc: "/sponsors/icons/connectips.webp",
    qrSrc: "/sponsors/connectips.webp",
    qrSrcSet:
      "/sponsors/connectips-480.webp 480w, /sponsors/connectips.webp 720w",
    width: 720,
    height: 788,
    payTo: "9867597146",
    holder: "Ashok Rimal",
    mobileNumber: true,
    webUrl: "https://connectips.com",
  },
  {
    id: "global-ime",
    name: "Global IME Bank",
    iconSrc: "/sponsors/icons/global-ime.webp",
    qrSrc: "/sponsors/global-ime.webp",
    qrSrcSet:
      "/sponsors/global-ime-480.webp 480w, /sponsors/global-ime.webp 720w",
    width: 720,
    height: 1043,
    payTo: "24507010099907",
    holder: "Ashok Rimal",
    accountNumber: true,
  },
];
