import { ImageResponse } from "next/og";

export const alt =
  "RagatLive support page — help keep RagatLive running with hosting, alerts and the domain";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Share preview for /support. Shown when a link to the support page is posted
 * in WhatsApp, Telegram or X. Flat colours and no photos keep the PNG small
 * for a slow phone.
 */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #fff5f5 0%, #ffffff 55%, #ffe4e6 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <svg
              width="92"
              height="92"
              viewBox="0 0 512 512"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect width="512" height="512" rx="116" fill="#dc2626" />
              <path
                d="M256 92c-56 70-100 116-100 168a100 100 0 0 0 200 0c0-52-44-98-100-168Z"
                fill="#ffffff"
              />
            </svg>
            <div
              style={{
                display: "flex",
                fontSize: 46,
                fontWeight: 800,
                color: "#c91832",
                letterSpacing: "-0.02em",
              }}
            >
              RagatLive
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "16px 36px",
              borderRadius: 999,
              background: "#c91832",
              color: "#ffffff",
              fontSize: 36,
              fontWeight: 800,
              letterSpacing: "0.04em",
            }}
          >
            SUPPORT
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "flex",
              fontSize: 92,
              fontWeight: 900,
              color: "#111827",
              lineHeight: 1.04,
              letterSpacing: "-0.03em",
            }}
          >
            Help keep RagatLive running.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 34,
              color: "#4b5563",
              lineHeight: 1.3,
            }}
          >
            Free, open source blood coordination for Nepal.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <div style={{ display: "flex", fontSize: 28, color: "#374151" }}>
            No ads · No paywalls · No logins
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              fontWeight: 700,
              color: "#c91832",
            }}
          >
            ragatlive.vercel.app/support
          </div>
        </div>
      </div>
    ),
    size,
  );
}
