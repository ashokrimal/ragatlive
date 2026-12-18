/**
 * Shared trust rules for blood requests.
 *
 * The phone check proves the requester controls the contact number. The
 * hospital check proves the hospital name and district are on the admin list.
 * Both checks are needed for a fully verified request; when neither passes the
 * request is clearly marked as unverified in the UI.
 */

export type RequestTrust = "verified" | "partial" | "unverified";

export interface RequestTrustSummary {
  requesterVerified: boolean;
  hospitalVerified: boolean;
  trust: RequestTrust;
  isUnverified: boolean;
}

export function requestTrust(
  request: Pick<PublicRequestTrustFields, "hospitalVerified" | "phoneVerified">,
): RequestTrustSummary {
  const requesterVerified = request.phoneVerified === true;
  const hospitalVerified = request.hospitalVerified === true;
  const passed = Number(requesterVerified) + Number(hospitalVerified);
  const trust: RequestTrust =
    passed === 2 ? "verified" : passed === 1 ? "partial" : "unverified";
  return {
    requesterVerified,
    hospitalVerified,
    trust,
    isUnverified: trust === "unverified",
  };
}

export interface PublicRequestTrustFields {
  hospitalVerified?: boolean;
  phoneVerified?: boolean;
}
