import { ImageResponse } from "next/og";
import { getRequestByCode } from "@/server/db";

export const runtime = "nodejs";
export const alt = "RagatLive blood request";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Props = { params: Promise<{ code: string }> };

export default async function Image({ params }: Props) {
  const { code } = await params;
  const request = await getRequestByCode(code).catch(() => null);

  const bloodGroup = request?.bloodGroup ?? "O+";
  const hospital = request?.hospitalName ?? "Hospital";
  const city = request?.city ?? "Nepal";
  const district = request?.district ?? "";
  const urgency = request?.urgency ?? "URGENT";
  const units = request?.unitsNeeded ?? 1;
  const status = request?.status ?? "ACTIVE";

  const urgencyColor =
    urgency === "CRITICAL"
      ? "#b91c1c"
      : urgency === "URGENT"
        ? "#c2410c"
        : "#1d4ed8";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px",
          background: "linear-gradient(135deg, #fff5f5 0%, #ffffff 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              fontSize: 32,
              fontWeight: 800,
              color: "#c91832",
            }}
          >
            RagatLive
          </div>
          <div
            style={{
              fontSize: 20,
              color: "#6b7280",
            }}
          >
            Live blood requests across Nepal
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "20px",
            }}
          >
            <div
              style={{
                fontSize: 96,
                fontWeight: 900,
                color: urgencyColor,
                lineHeight: 1,
              }}
            >
              {bloodGroup}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color: "#111827",
                }}
              >
                {`${units} unit${units > 1 ? "s" : ""} needed`}
              </div>
              <div
                style={{
                  fontSize: 22,
                  color: urgencyColor,
                  fontWeight: 700,
                }}
              >
                {urgency}
              </div>
            </div>
          </div>
          <div
            style={{
              fontSize: 40,
              fontWeight: 700,
              color: "#111827",
            }}
          >
            {hospital}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              color: "#4b5563",
            }}
          >
            {city}
            {district && district !== city ? `, ${district}` : ""}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div
            style={{
              fontSize: 20,
              color: "#6b7280",
            }}
          >
            {status === "ACTIVE"
              ? "Live status · contact shown while active"
              : `Request ${status.toLowerCase()}`}
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: "#c91832",
            }}
          >
            ragatlive.vercel.app
          </div>
        </div>
      </div>
    ),
    size,
  );
}