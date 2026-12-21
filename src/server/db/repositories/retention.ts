import { ready } from "../client";
import { getPrisma } from "../prisma";
import { memPurgeExpiredData } from "../memory";
import { RETENTION_DAYS, type PurgeSummary } from "@/server/retention";

const DAY_MS = 86_400_000;

function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

/**
 * Delete or scrub data that RagatLive no longer needs.
 *
 * Completed requests keep their row for statistics but lose the contact
 * number, patient name, notes and requester id. Message bodies, relay codes,
 * webhook ids and OTP rows are deleted outright. A donor who switched
 * availability off two years ago is removed.
 */
export async function purgeExpiredData(
  now: Date = new Date(),
): Promise<PurgeSummary> {
  if (!(await ready())) return memPurgeExpiredData(now);

  const prisma = getPrisma();

  const requests = await prisma.bloodRequest.updateMany({
    where: {
      status: { not: "ACTIVE" },
      createdAt: { lt: daysBefore(now, RETENTION_DAYS.completedRequestPii) },
      contactPhone: { not: "purged" },
    },
    data: {
      contactPhone: "purged",
      patientName: null,
      notes: null,
      requesterWaId: null,
    },
  });

  const reports = await prisma.abuseReport.updateMany({
    where: {
      createdAt: { lt: daysBefore(now, RETENTION_DAYS.abuseReportPii) },
      OR: [{ reporterPhone: { not: null } }, { details: { not: null } }],
    },
    data: { reporterPhone: null, details: null },
  });

  const verifications = await prisma.phoneVerification.deleteMany({
    where: {
      createdAt: { lt: daysBefore(now, RETENTION_DAYS.phoneVerification) },
    },
  });

  const deliveries = await prisma.webhookDelivery.deleteMany({
    where: {
      receivedAt: { lt: daysBefore(now, RETENTION_DAYS.webhookDelivery) },
    },
  });

  const messages = await prisma.messageLog.deleteMany({
    where: {
      createdAt: { lt: daysBefore(now, RETENTION_DAYS.messageLog) },
    },
  });

  const relays = await prisma.contactRelay.deleteMany({
    where: {
      createdAt: { lt: daysBefore(now, RETENTION_DAYS.contactRelay) },
    },
  });

  // Close relays that have been idle for a week before they are deleted.
  const idleCutoff = daysBefore(now, 7);
  const activeRelays = await prisma.relayMessage.findMany({
    where: { createdAt: { gt: idleCutoff } },
    distinct: ["relayId"],
    select: { relayId: true },
  });
  await prisma.contactRelay.updateMany({
    where: {
      status: "OPEN",
      createdAt: { lt: idleCutoff },
      id: { notIn: activeRelays.map((row) => row.relayId) },
    },
    data: { status: "CLOSED" },
  });

  await prisma.relayMessage.deleteMany({
    where: {
      createdAt: { lt: daysBefore(now, RETENTION_DAYS.contactRelay) },
    },
  });

  // Predictive alerts hold a donor phone number. The frequency caps only
  // look back 30 days, so older rows have no operational use.
  const predictiveAlerts = await prisma.predictiveAlert.deleteMany({
    where: {
      createdAt: { lt: daysBefore(now, RETENTION_DAYS.predictiveAlert) },
    },
  });

  const donors = await prisma.donor.deleteMany({
    where: {
      isAvailable: false,
      createdAt: { lt: daysBefore(now, RETENTION_DAYS.inactiveDonor) },
    },
  });

  return {
    scrubbedRequests: requests.count,
    scrubbedReports: reports.count,
    deletedPhoneVerifications: verifications.count,
    deletedWebhookDeliveries: deliveries.count,
    deletedMessageLogs: messages.count,
    deletedContactRelays: relays.count,
    deletedPredictiveAlerts: predictiveAlerts.count,
    deletedDonors: donors.count,
  };
}
