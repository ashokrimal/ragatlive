export type Province =
  | "Koshi"
  | "Madhesh"
  | "Bagmati"
  | "Gandaki"
  | "Lumbini"
  | "Karnali"
  | "Sudurpashchim";

export interface DistrictInfo {
  name: string;
  province: Province;
  cities: string[];
  hospitals: string[];
}

export const PROVINCES: Province[] = [
  "Koshi",
  "Madhesh",
  "Bagmati",
  "Gandaki",
  "Lumbini",
  "Karnali",
  "Sudurpashchim",
];

/** All 77 districts of Nepal with their major cities and referral hospitals. */
export const DISTRICTS: DistrictInfo[] = [
  // Koshi (14)
  { name: "Bhojpur", province: "Koshi", cities: ["Bhojpur", "Dingla"], hospitals: ["Bhojpur District Hospital"] },
  { name: "Dhankuta", province: "Koshi", cities: ["Dhankuta", "Hile"], hospitals: ["Dhankuta District Hospital"] },
  { name: "Ilam", province: "Koshi", cities: ["Ilam", "Mai Pokhari"], hospitals: ["Ilam District Hospital"] },
  { name: "Jhapa", province: "Koshi", cities: ["Bhadrapur", "Damak", "Birtamod"], hospitals: ["Mechi Provincial Hospital", "Damak Hospital"] },
  { name: "Khotang", province: "Koshi", cities: ["Diktel"], hospitals: ["Khotang District Hospital"] },
  { name: "Morang", province: "Koshi", cities: ["Biratnagar", "Urlabari"], hospitals: ["Koshi Hospital", "Nobel Medical College", "Birta City Hospital"] },
  { name: "Okhaldhunga", province: "Koshi", cities: ["Okhaldhunga"], hospitals: ["Okhaldhunga Community Hospital"] },
  { name: "Panchthar", province: "Koshi", cities: ["Phidim"], hospitals: ["Panchthar District Hospital"] },
  { name: "Sankhuwasabha", province: "Koshi", cities: ["Khandbari"], hospitals: ["Sankhuwasabha District Hospital"] },
  { name: "Solukhumbu", province: "Koshi", cities: ["Salleri", "Lukla"], hospitals: ["Solukhumbu District Hospital"] },
  { name: "Sunsari", province: "Koshi", cities: ["Dharan", "Itahari"], hospitals: ["BP Koirala Institute of Health Sciences", "Itahari Hospital"] },
  { name: "Taplejung", province: "Koshi", cities: ["Taplejung"], hospitals: ["Taplejung District Hospital"] },
  { name: "Terhathum", province: "Koshi", cities: ["Myanglung"], hospitals: ["Terhathum District Hospital"] },
  { name: "Udayapur", province: "Koshi", cities: ["Gaighat", "Katari"], hospitals: ["Udayapur District Hospital"] },

  // Madhesh (8)
  { name: "Bara", province: "Madhesh", cities: ["Kalaiya", "Simara"], hospitals: ["Bara District Hospital", "Simara Hospital"] },
  { name: "Dhanusha", province: "Madhesh", cities: ["Janakpur"], hospitals: ["Janakpur Provincial Hospital", "Mithila Hospital"] },
  { name: "Mahottari", province: "Madhesh", cities: ["Jaleshwar"], hospitals: ["Mahottari District Hospital"] },
  { name: "Parsa", province: "Madhesh", cities: ["Birgunj"], hospitals: ["Narayani Provincial Hospital", "Gandak Medical College"] },
  { name: "Rautahat", province: "Madhesh", cities: ["Gaur"], hospitals: ["Rautahat District Hospital"] },
  { name: "Saptari", province: "Madhesh", cities: ["Rajbiraj"], hospitals: ["Saptari District Hospital"] },
  { name: "Sarlahi", province: "Madhesh", cities: ["Malangwa"], hospitals: ["Sarlahi District Hospital"] },
  { name: "Siraha", province: "Madhesh", cities: ["Siraha", "Lahan"], hospitals: ["Siraha District Hospital", "Lahan Hospital"] },

  // Bagmati (13)
  { name: "Bhaktapur", province: "Bagmati", cities: ["Bhaktapur"], hospitals: ["Bhaktapur Hospital", "Madhyapur Hospital"] },
  { name: "Chitwan", province: "Bagmati", cities: ["Bharatpur", "Ratnapark"], hospitals: ["Bharatpur Hospital", "Chitwan Medical College", "BP Koirala Memorial Cancer Hospital"] },
  { name: "Dhading", province: "Bagmati", cities: ["Nilkantha", "Dhading Besi"], hospitals: ["Dhading District Hospital"] },
  { name: "Dolakha", province: "Bagmati", cities: ["Charikot"], hospitals: ["Dolakha District Hospital"] },
  { name: "Kathmandu", province: "Bagmati", cities: ["Kathmandu", "Budhanilkantha"], hospitals: ["Bir Hospital", "Tribhuvan University Teaching Hospital", "Grande International Hospital", "Norvic International Hospital", "Manmohan Cardiothoracic Center"] },
  { name: "Kavrepalanchok", province: "Bagmati", cities: ["Dhulikhel", "Banepa"], hospitals: ["Dhulikhel Hospital", "Banepa Hospital"] },
  { name: "Lalitpur", province: "Bagmati", cities: ["Lalitpur", "Patan"], hospitals: ["Patan Hospital", "Nepal Mediciti", "B&B Hospital"] },
  { name: "Makwanpur", province: "Bagmati", cities: ["Hetauda"], hospitals: ["Hetauda Hospital", "Chure Hill Hospital"] },
  { name: "Nuwakot", province: "Bagmati", cities: ["Bidur", "Trishuli"], hospitals: ["Trishuli District Hospital"] },
  { name: "Ramechhap", province: "Bagmati", cities: ["Manthali"], hospitals: ["Ramechhap District Hospital"] },
  { name: "Rasuwa", province: "Bagmati", cities: ["Dhunche"], hospitals: ["Rasuwa District Hospital"] },
  { name: "Sindhuli", province: "Bagmati", cities: ["Kamalamai", "Sindhuli"], hospitals: ["Sindhuli Hospital"] },
  { name: "Sindhupalchok", province: "Bagmati", cities: ["Chautara"], hospitals: ["Sindhupalchok District Hospital"] },

  // Gandaki (11)
  { name: "Baglung", province: "Gandaki", cities: ["Baglung", "Beni"], hospitals: ["Dhaulagiri Provincial Hospital"] },
  { name: "Gorkha", province: "Gandaki", cities: ["Gorkha", "Barpak"], hospitals: ["Gorkha District Hospital"] },
  { name: "Kaski", province: "Gandaki", cities: ["Pokhara", "Lekhnath"], hospitals: ["Gandaki Provincial Hospital", "Manipal Teaching Hospital", "Fewa City Hospital"] },
  { name: "Lamjung", province: "Gandaki", cities: ["Besisahar"], hospitals: ["Lamjung District Hospital"] },
  { name: "Manang", province: "Gandaki", cities: ["Chame"], hospitals: ["Manang District Hospital"] },
  { name: "Mustang", province: "Gandaki", cities: ["Jomsom"], hospitals: ["Mustang District Hospital"] },
  { name: "Myagdi", province: "Gandaki", cities: ["Beni"], hospitals: ["Myagdi District Hospital"] },
  { name: "Nawalpur", province: "Gandaki", cities: ["Kawasoti", "Gaindakot"], hospitals: ["Madhyabindu District Hospital"] },
  { name: "Parbat", province: "Gandaki", cities: ["Kusma"], hospitals: ["Parbat District Hospital"] },
  { name: "Syangja", province: "Gandaki", cities: ["Putalibazar", "Waling"], hospitals: ["Syangja District Hospital"] },
  { name: "Tanahun", province: "Gandaki", cities: ["Damauli"], hospitals: ["Damauli District Hospital"] },

  // Lumbini (12)
  { name: "Arghakhanchi", province: "Lumbini", cities: ["Sandhikharka"], hospitals: ["Arghakhanchi District Hospital"] },
  { name: "Banke", province: "Lumbini", cities: ["Nepalgunj", "Kohalpur"], hospitals: ["Bheri Provincial Hospital", "Nepalgunj Medical College"] },
  { name: "Bardiya", province: "Lumbini", cities: ["Gulariya", "Rajapur"], hospitals: ["Bardiya District Hospital"] },
  { name: "Dang", province: "Lumbini", cities: ["Ghorahi", "Tulsipur"], hospitals: ["Rapti Provincial Hospital", "Lamahi Hospital"] },
  { name: "Gulmi", province: "Lumbini", cities: ["Tamghas"], hospitals: ["Gulmi District Hospital"] },
  { name: "Kapilvastu", province: "Lumbini", cities: ["Taulihawa", "Krishnanagar"], hospitals: ["Kapilvastu District Hospital"] },
  { name: "Parasi", province: "Lumbini", cities: ["Ramgram"], hospitals: ["Parasi District Hospital"] },
  { name: "Palpa", province: "Lumbini", cities: ["Tansen"], hospitals: ["Lumbini Medical College", "Tansen Mission Hospital"] },
  { name: "Pyuthan", province: "Lumbini", cities: ["Bijubar"], hospitals: ["Pyuthan District Hospital"] },
  { name: "Rolpa", province: "Lumbini", cities: ["Liwang"], hospitals: ["Rolpa District Hospital"] },
  { name: "Rukum East", province: "Lumbini", cities: ["Rukumkot"], hospitals: ["Rukum East District Hospital"] },
  { name: "Rupandehi", province: "Lumbini", cities: ["Butwal", "Bhairahawa", "Siddharthanagar"], hospitals: ["Lumbini Provincial Hospital", "Universal College of Medical Sciences", "Siddhartha Hospital", "Crimson Hospital"] },

  // Karnali (10)
  { name: "Dailekh", province: "Karnali", cities: ["Dailekh", "Narayan"], hospitals: ["Dailekh District Hospital"] },
  { name: "Dolpa", province: "Karnali", cities: ["Dunai"], hospitals: ["Dolpa District Hospital"] },
  { name: "Humla", province: "Karnali", cities: ["Simikot"], hospitals: ["Humla District Hospital"] },
  { name: "Jajarkot", province: "Karnali", cities: ["Khalanga"], hospitals: ["Jajarkot District Hospital"] },
  { name: "Jumla", province: "Karnali", cities: ["Jumla"], hospitals: ["Karnali Academy of Health Sciences"] },
  { name: "Kalikot", province: "Karnali", cities: ["Manma"], hospitals: ["Kalikot District Hospital"] },
  { name: "Mugu", province: "Karnali", cities: ["Gamgadhi"], hospitals: ["Mugu District Hospital"] },
  { name: "Rukum West", province: "Karnali", cities: ["Musikot"], hospitals: ["Rukum West District Hospital"] },
  { name: "Salyan", province: "Karnali", cities: ["Salyan"], hospitals: ["Salyan District Hospital"] },
  { name: "Surkhet", province: "Karnali", cities: ["Birendranagar", "Surkhet"], hospitals: ["Karnali Provincial Hospital"] },

  // Sudurpashchim (9)
  { name: "Achham", province: "Sudurpashchim", cities: ["Mangalsen"], hospitals: ["Achham District Hospital"] },
  { name: "Baitadi", province: "Sudurpashchim", cities: ["Dasharathchand"], hospitals: ["Baitadi District Hospital"] },
  { name: "Bajhang", province: "Sudurpashchim", cities: ["Chainpur"], hospitals: ["Bajhang District Hospital"] },
  { name: "Bajura", province: "Sudurpashchim", cities: ["Martadi"], hospitals: ["Bajura District Hospital"] },
  { name: "Dadeldhura", province: "Sudurpashchim", cities: ["Dadeldhura"], hospitals: ["Dadeldhura District Hospital"] },
  { name: "Darchula", province: "Sudurpashchim", cities: ["Khalanga"], hospitals: ["Darchula District Hospital"] },
  { name: "Doti", province: "Sudurpashchim", cities: ["Silgadhi"], hospitals: ["Doti District Hospital"] },
  { name: "Kailali", province: "Sudurpashchim", cities: ["Dhangadhi", "Tikapur"], hospitals: ["Seti Provincial Hospital", "Tikapur Hospital"] },
  { name: "Kanchanpur", province: "Sudurpashchim", cities: ["Mahendranagar", "Bhimdatta"], hospitals: ["Mahakali Provincial Hospital"] },
];

export const DISTRICT_NAMES = DISTRICTS.map((d) => d.name);

const ALIASES: Record<string, string> = {
  ktm: "Kathmandu",
  kathmandu: "Kathmandu",
  pkr: "Kaski",
  pokhara: "Kaski",
  btl: "Rupandehi",
  butwal: "Rupandehi",
  bhw: "Rupandehi",
  bhr: "Rupandehi",
  bhairahawa: "Rupandehi",
  siddharthanagar: "Rupandehi",
  brt: "Morang",
  biratnagar: "Morang",
  npr: "Banke",
  nepalgunj: "Banke",
  dhn: "Sunsari",
  dharan: "Sunsari",
  het: "Makwanpur",
  hetauda: "Makwanpur",
  jnk: "Dhanusha",
  janakpur: "Dhanusha",
  brj: "Parsa",
  birgunj: "Parsa",
  dhi: "Kailali",
  dhangadhi: "Kailali",
  brt_hospital: "Morang",
  chitwan: "Chitwan",
  bharatpur: "Chitwan",
  lalitpur: "Lalitpur",
  patan: "Lalitpur",
  bhaktapur: "Bhaktapur",
  birgunj_: "Parsa",
};

export function getDistrict(name: string): DistrictInfo | undefined {
  const cleaned = name.trim().toLowerCase();
  return DISTRICTS.find(
    (d) =>
      d.name.toLowerCase() === cleaned ||
      d.cities.some((c) => c.toLowerCase() === cleaned),
  );
}

export function districtFromCity(city: string): DistrictInfo | undefined {
  const cleaned = city.trim().toLowerCase();
  return DISTRICTS.find((d) =>
    d.cities.some((c) => c.toLowerCase() === cleaned),
  );
}

/** Resolve free text (district, city or common shorthand) to a district. */
export function resolveDistrict(text: string): DistrictInfo | undefined {
  const lower = text.trim().toLowerCase();
  const alias = ALIASES[lower];
  if (alias) return getDistrict(alias);

  const byName = DISTRICTS.find((d) => d.name.toLowerCase() === lower);
  if (byName) return byName;

  return DISTRICTS.find((d) =>
    d.cities.some((c) => c.toLowerCase() === lower),
  );
}

export const ALL_HOSPITALS = DISTRICTS.flatMap((d) =>
  d.hospitals.map((h) => ({ hospital: h, district: d.name, city: d.cities[0] })),
);
