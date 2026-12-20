/**
 * Server-side persistence. One client owns the pool and the schema; each
 * repository owns the queries for its table. Import from here, not from a
 * repository file, so call sites stay stable if a table moves.
 */
export * from "./client";
export * from "./schema";
export * from "./repositories/requests";
export * from "./repositories/requester-data";
export * from "./repositories/donors";
export * from "./repositories/whatsapp";
export * from "./repositories/alerts";
export * from "./repositories/reports";
export * from "./repositories/verified-hospitals";
export * from "./repositories/phone-verifications";
export * from "./repositories/telegram-verifications";
export * from "./repositories/whatsapp-verifications";
export * from "./repositories/email-verifications";
export * from "./repositories/blood-banks";
export * from "./repositories/contact-relays";
export * from "./repositories/stats";
export * from "./repositories/analytics";
export * from "./repositories/retention";
export * from "./repositories/donor-offers";
export * from "./repositories/predictive";
export * from "./repositories/sponsors";
export * from "./repositories/supporter-name-requests";
export * from "./repositories/cron-runs";
export * from "./repositories/data-requests";
export * from "./repositories/admin-audit";
export * from "./repositories/request-status-audit";
export * from "./repositories/donor-proofs";
export * from "./repositories/blood-bank-stock";
export * from "./repositories/hospital-confirmations";
