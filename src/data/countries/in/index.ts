import type { CountryPack } from "../types";

/**
 * India pack. This is a starter pack, not a complete district list: it proves
 * a second country can run through the same pickers and phone rules without
 * touching core logic. Extend districts/provinces as coverage grows.
 */
export const IN_PACK: CountryPack = {
  code: "in",
  name: "India",
  demonym: "Indian",
  defaultLanguage: "en",
  provinces: [
    "Maharashtra",
    "Karnataka",
    "Tamil Nadu",
    "West Bengal",
    "Uttar Pradesh",
    "Bihar",
    "Delhi",
  ],
  districts: [
    { name: "Mumbai", province: "Maharashtra", cities: ["Mumbai", "Bandra"], hospitals: ["KEM Hospital", "Lilavati Hospital"] },
    { name: "Pune", province: "Maharashtra", cities: ["Pune", "Pimpri"], hospitals: ["Sassoon General Hospital"] },
    { name: "Nagpur", province: "Maharashtra", cities: ["Nagpur"], hospitals: ["Government Medical College Nagpur"] },
    { name: "Bengaluru Urban", province: "Karnataka", cities: ["Bengaluru"], hospitals: ["Victoria Hospital", "Bowring Hospital"] },
    { name: "Mysuru", province: "Karnataka", cities: ["Mysuru"], hospitals: ["KR Hospital"] },
    { name: "Chennai", province: "Tamil Nadu", cities: ["Chennai"], hospitals: ["Rajiv Gandhi Government General Hospital"] },
    { name: "Coimbatore", province: "Tamil Nadu", cities: ["Coimbatore"], hospitals: ["Coimbatore Medical College Hospital"] },
    { name: "Madurai", province: "Tamil Nadu", cities: ["Madurai"], hospitals: ["Government Rajaji Hospital"] },
    { name: "Kolkata", province: "West Bengal", cities: ["Kolkata"], hospitals: ["Medical College Kolkata"] },
    { name: "Darjeeling", province: "West Bengal", cities: ["Darjeeling", "Siliguri"], hospitals: ["North Bengal Medical College"] },
    { name: "Lucknow", province: "Uttar Pradesh", cities: ["Lucknow"], hospitals: ["King George's Medical University"] },
    { name: "Kanpur Nagar", province: "Uttar Pradesh", cities: ["Kanpur"], hospitals: ["GSVM Medical College"] },
    { name: "Patna", province: "Bihar", cities: ["Patna"], hospitals: ["Patna Medical College Hospital"] },
    { name: "Gaya", province: "Bihar", cities: ["Gaya"], hospitals: ["Anugrah Narayan Magadh Medical College"] },
    { name: "Central Delhi", province: "Delhi", cities: ["New Delhi"], hospitals: ["AIIMS New Delhi", "Safdarjung Hospital"] },
  ],
  aliases: {
    bom: "Mumbai",
    mumbai: "Mumbai",
    pune: "Pune",
    blr: "Bengaluru Urban",
    bangalore: "Bengaluru Urban",
    bengaluru: "Bengaluru Urban",
    madras: "Chennai",
    chennai: "Chennai",
    kolkata: "Kolkata",
    calcutta: "Kolkata",
    lucknow: "Lucknow",
    patna: "Patna",
    delhi: "Central Delhi",
  },
  phone: {
    callingCode: "91",
    nationalLength: 10,
    trunkPrefix: "0",
    nationalPattern: /^[6-9]\d{9}$/,
    placeholderHint: "98XXXXXXXX",
    example: "+919876543210",
  },
  labels: { district: "District", province: "State" },
};
