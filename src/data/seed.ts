import { DISTRICTS } from "@/data/nepal-locations";
import type { BloodGroup, BloodRequest, Database, Donor } from "@/lib/types";
import { makeId } from "@/lib/utils";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function at(offsetMs: number): string {
  return new Date(Date.now() - offsetMs).toISOString();
}

function inHours(hours: number): string {
  return new Date(Date.now() + hours * HOUR).toISOString();
}

interface SeedRequest {
  code: string;
  bloodGroup: BloodGroup;
  units: number;
  urgency: BloodRequest["urgency"];
  patient?: string;
  hospital: string;
  city: string;
  district: string;
  phone: string;
  waId?: string;
  notes?: string;
  source: BloodRequest["source"];
  status: BloodRequest["status"];
  createdAt: string;
  fulfilledAt?: string;
  expiresAt: string;
}

const REQUESTS: SeedRequest[] = [
  {
    code: "R482",
    bloodGroup: "O+",
    units: 2,
    urgency: "CRITICAL",
    patient: "Sita Gurung",
    hospital: "Lumbini Provincial Hospital",
    city: "Butwal",
    district: "Rupandehi",
    phone: "+9779841234567",
    waId: "+9779841234567",
    notes: "Emergency surgery at 8 AM — platelets also needed.",
    source: "WHATSAPP",
    status: "ACTIVE",
    createdAt: at(12 * MINUTE),
    expiresAt: inHours(23),
  },
  {
    code: "R517",
    bloodGroup: "A-",
    units: 1,
    urgency: "URGENT",
    patient: "Bikash Thapa",
    hospital: "Manipal Teaching Hospital",
    city: "Pokhara",
    district: "Kaski",
    phone: "+9779856012345",
    notes: "Dialysis patient, transfusion before evening rounds.",
    source: "WEB",
    status: "ACTIVE",
    createdAt: at(48 * MINUTE),
    expiresAt: inHours(23),
  },
  {
    code: "R503",
    bloodGroup: "B+",
    units: 3,
    urgency: "URGENT",
    patient: "Anita Shrestha",
    hospital: "Bir Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    phone: "+9779801122334",
    notes: "Thalassemia transfusion, regular donor needed.",
    source: "WEB",
    status: "ACTIVE",
    createdAt: at(140 * MINUTE),
    expiresAt: inHours(21),
  },
  {
    code: "R496",
    bloodGroup: "AB-",
    units: 2,
    urgency: "CRITICAL",
    patient: "Ramesh Limbu",
    hospital: "Koshi Hospital",
    city: "Biratnagar",
    district: "Morang",
    phone: "+9779812345678",
    notes: "Road accident, ICU — universal plasma not available.",
    source: "WHATSAPP",
    status: "ACTIVE",
    createdAt: at(35 * MINUTE),
    expiresAt: inHours(23),
  },
  {
    code: "R461",
    bloodGroup: "O-",
    units: 2,
    urgency: "CRITICAL",
    patient: "Prakash Adhikari",
    hospital: "Grande International Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    phone: "+9779845678901",
    notes: "Post-partum haemorrhage.",
    source: "WEB",
    status: "EXPIRED",
    createdAt: at(30 * HOUR),
    expiresAt: at(6 * HOUR),
  },
  {
    code: "R455",
    bloodGroup: "B+",
    units: 1,
    urgency: "URGENT",
    patient: "Sunita Rai",
    hospital: "Bir Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    phone: "+9779840011223",
    notes: "Two donors arrived — request closed.",
    source: "WHATSAPP",
    status: "FULFILLED",
    createdAt: at(2 * HOUR),
    fulfilledAt: at(70 * MINUTE),
    expiresAt: inHours(22),
  },
  {
    code: "R488",
    bloodGroup: "A+",
    units: 2,
    urgency: "URGENT",
    patient: "Hari Chaudhary",
    hospital: "Bheri Provincial Hospital",
    city: "Nepalgunj",
    district: "Banke",
    phone: "+9779861122334",
    notes: "Road accident on the highway, family at the gate.",
    source: "WEB",
    status: "ACTIVE",
    createdAt: at(3 * HOUR),
    expiresAt: inHours(20),
  },
  {
    code: "R474",
    bloodGroup: "O+",
    units: 1,
    urgency: "NORMAL",
    patient: "Maya Tamang",
    hospital: "Bharatpur Hospital",
    city: "Bharatpur",
    district: "Chitwan",
    phone: "+9779857112233",
    notes: "Scheduled C-section on Friday morning.",
    source: "WEB",
    status: "ACTIVE",
    createdAt: at(8 * HOUR),
    expiresAt: inHours(16),
  },
  {
    code: "R469",
    bloodGroup: "AB+",
    units: 1,
    urgency: "URGENT",
    patient: "Dipesh Karki",
    hospital: "BP Koirala Institute of Health Sciences",
    city: "Dharan",
    district: "Sunsari",
    phone: "+9779812233445",
    source: "WHATSAPP",
    status: "ACTIVE",
    createdAt: at(4 * HOUR),
    expiresAt: inHours(19),
  },
  {
    code: "R441",
    bloodGroup: "B-",
    units: 1,
    urgency: "NORMAL",
    patient: "Kamala Poudel",
    hospital: "Gandaki Provincial Hospital",
    city: "Pokhara",
    district: "Kaski",
    phone: "+9779807788990",
    source: "WEB",
    status: "ACTIVE",
    createdAt: at(9 * HOUR),
    expiresAt: inHours(14),
  },
];

interface SeedDonor {
  name: string;
  bloodGroup: BloodGroup;
  phone: string;
  city: string;
  district: string;
  lastDonatedDaysAgo?: number;
  available?: boolean;
}

const DONORS: SeedDonor[] = [
  { name: "Aarav Sharma", bloodGroup: "O+", phone: "+9779801000001", city: "Butwal", district: "Rupandehi", lastDonatedDaysAgo: 140 },
  { name: "Nisha Karki", bloodGroup: "O-", phone: "+9779801000002", city: "Butwal", district: "Rupandehi" },
  { name: "Suman Gurung", bloodGroup: "O+", phone: "+9779801000003", city: "Bhairahawa", district: "Rupandehi", lastDonatedDaysAgo: 20 },
  { name: "Puja Thapa", bloodGroup: "A+", phone: "+9779801000004", city: "Pokhara", district: "Kaski" },
  { name: "Rajan Bhattarai", bloodGroup: "A-", phone: "+9779801000005", city: "Pokhara", district: "Kaski", lastDonatedDaysAgo: 60 },
  { name: "Sabina Shrestha", bloodGroup: "B+", phone: "+9779801000006", city: "Kathmandu", district: "Kathmandu" },
  { name: "Manoj Rai", bloodGroup: "B-", phone: "+9779801000007", city: "Dharan", district: "Sunsari" },
  { name: "Kritika Joshi", bloodGroup: "AB+", phone: "+9779801000008", city: "Biratnagar", district: "Morang" },
  { name: "Bibek Adhikari", bloodGroup: "AB-", phone: "+9779801000009", city: "Biratnagar", district: "Morang" },
  { name: "Sarita Yadav", bloodGroup: "A+", phone: "+9779801000010", city: "Janakpur", district: "Dhanusha" },
  { name: "Deepak Bista", bloodGroup: "O+", phone: "+9779801000011", city: "Nepalgunj", district: "Banke", lastDonatedDaysAgo: 10 },
  { name: "Anjali Regmi", bloodGroup: "B+", phone: "+9779801000012", city: "Bharatpur", district: "Chitwan" },
  { name: "Sagar Poudel", bloodGroup: "O-", phone: "+9779801000013", city: "Kathmandu", district: "Kathmandu" },
];

export function createSeedDatabase(): Database {
  // These rows imitate real patients, hospitals and phone numbers. They exist
  // for a local demo only (SEED_DEMO_DATA=1) and must never reach a deployment,
  // where the board may only show requests that someone actually posted.
  if (process.env.SEED_DEMO_DATA !== "1") {
    return { requests: [], donors: [], sessions: {}, messages: [] };
  }

  const requests: BloodRequest[] = REQUESTS.map((r) => ({
    id: makeId(),
    shortCode: r.code,
    bloodGroup: r.bloodGroup,
    unitsNeeded: r.units,
    urgency: r.urgency,
    patientName: r.patient ?? null,
    hospitalName: r.hospital,
    city: r.city,
    district: r.district,
    contactPhone: r.phone,
    requesterWaId: r.waId ?? null,
    status: r.status,
    source: r.source,
    notes: r.notes ?? null,
    createdAt: r.createdAt,
    fulfilledAt: r.fulfilledAt ?? null,
    expiresAt: r.expiresAt,
  }));

  const donors: Donor[] = DONORS.map((d) => ({
    id: makeId(),
    name: d.name,
    bloodGroup: d.bloodGroup,
    phone: d.phone,
    waId: d.phone,
    city: d.city,
    district: d.district,
    isAvailable: d.available ?? true,
    lastDonatedAt: d.lastDonatedDaysAgo
      ? new Date(Date.now() - d.lastDonatedDaysAgo * 86_400_000).toISOString()
      : null,
    createdAt: new Date(Date.now() - 30 * 86_400_000).toISOString(),
  }));

  // Sanity check that the full district dataset is available to the seed.
  if (DISTRICTS.length !== 77) {
    console.warn(`Expected 77 districts, found ${DISTRICTS.length}`);
  }

  return { requests, donors, sessions: {}, messages: [] };
}
