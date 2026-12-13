/**
 * Data retention policy.
 *
 * RagatLive stores phone numbers so families and donors can be contacted. A
 * closed request has no reason to keep one forever: a database dump from a
 * breach should not expose years of hospital-gate phone numbers.
 *
 * The values are deliberately short. Statistics stay, because the request row
 * keeps its district, blood group, status and dates; only the personal fields
 * are removed.
 */
export const RETENTION_DAYS = {
  /** Completed (fulfilled, cancelled, expired) request contact details. */
  completedRequestPii: 90,
  /** Abuse-report text and reporter number. */
  abuseReportPii: 90,
  /** Inbound/outbound message bodies, redacted before insert. Kept short: they exist only for short-term debugging. */
  messageLog: 7,
  /** Masked donor/requester relay codes. */
  contactRelay: 30,
  /** Predictive-alert history, which stores a donor phone number. */
  predictiveAlert: 90,
  /** Webhook ids exist only to stop a retry. */
  webhookDelivery: 7,
  /** Consumed or abandoned OTP codes. */
  phoneVerification: 7,
  /** Donors who switched themselves off and never came back. */
  inactiveDonor: 730,
} as const;

export interface PurgeSummary {
  scrubbedRequests: number;
  scrubbedReports: number;
  deletedPhoneVerifications: number;
  deletedWebhookDeliveries: number;
  deletedMessageLogs: number;
  deletedContactRelays: number;
  deletedPredictiveAlerts: number;
  deletedDonors: number;
}
