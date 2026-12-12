/**
 * Approximate district-headquarters coordinates for the lightweight request
 * map. These are for orientation only; the request itself still stores the
 * district and hospital name, not an exact location.
 */
export interface DistrictCoordinate {
  lat: number;
  lng: number;
}

export const NEPAL_MAP_BOUNDS = {
  minLat: 26.3,
  maxLat: 30.5,
  minLng: 80.0,
  maxLng: 88.3,
} as const;

/** A coarse outline of Nepal, as [lat, lng] points. */
export const NEPAL_OUTLINE: Array<[number, number]> = [
  [28.85, 80.05],
  [29.35, 80.45],
  [30.05, 81.0],
  [30.2, 81.8],
  [30.0, 82.5],
  [29.6, 83.2],
  [29.35, 84.0],
  [28.85, 85.0],
  [28.55, 85.8],
  [28.25, 86.5],
  [28.05, 87.2],
  [27.95, 87.9],
  [27.75, 88.15],
  [27.35, 88.0],
  [27.0, 87.4],
  [26.75, 86.6],
  [26.65, 85.7],
  [26.7, 84.8],
  [26.85, 83.9],
  [27.05, 83.0],
  [27.3, 82.2],
  [27.55, 81.4],
  [27.85, 80.7],
  [28.2, 80.15],
];

export const DISTRICT_COORDINATES: Record<string, DistrictCoordinate> = {
  // Koshi
  Bhojpur: { lat: 27.17, lng: 87.05 },
  Dhankuta: { lat: 26.98, lng: 87.34 },
  Ilam: { lat: 26.91, lng: 87.93 },
  Jhapa: { lat: 26.54, lng: 87.89 },
  Khotang: { lat: 27.2, lng: 86.79 },
  Morang: { lat: 26.45, lng: 87.27 },
  Okhaldhunga: { lat: 27.32, lng: 86.5 },
  Panchthar: { lat: 27.14, lng: 87.76 },
  Sankhuwasabha: { lat: 27.55, lng: 87.2 },
  Solukhumbu: { lat: 27.5, lng: 86.58 },
  Sunsari: { lat: 26.81, lng: 87.28 },
  Taplejung: { lat: 27.35, lng: 87.67 },
  Terhathum: { lat: 27.13, lng: 87.55 },
  Udayapur: { lat: 26.9, lng: 86.75 },

  // Madhesh
  Bara: { lat: 27.0, lng: 84.9 },
  Dhanusha: { lat: 26.73, lng: 85.92 },
  Mahottari: { lat: 26.65, lng: 85.8 },
  Parsa: { lat: 27.01, lng: 84.87 },
  Rautahat: { lat: 26.76, lng: 85.3 },
  Saptari: { lat: 26.6, lng: 86.75 },
  Sarlahi: { lat: 26.79, lng: 85.56 },
  Siraha: { lat: 26.65, lng: 86.2 },

  // Bagmati
  Bhaktapur: { lat: 27.67, lng: 85.43 },
  Chitwan: { lat: 27.53, lng: 84.43 },
  Dhading: { lat: 27.87, lng: 84.9 },
  Dolakha: { lat: 27.66, lng: 86.07 },
  Kathmandu: { lat: 27.72, lng: 85.32 },
  Kavrepalanchok: { lat: 27.62, lng: 85.55 },
  Lalitpur: { lat: 27.66, lng: 85.32 },
  Makwanpur: { lat: 27.42, lng: 85.03 },
  Nuwakot: { lat: 27.91, lng: 85.16 },
  Ramechhap: { lat: 27.49, lng: 86.09 },
  Rasuwa: { lat: 28.12, lng: 85.3 },
  Sindhuli: { lat: 27.25, lng: 85.97 },
  Sindhupalchok: { lat: 27.95, lng: 85.68 },

  // Gandaki
  Baglung: { lat: 28.27, lng: 83.59 },
  Gorkha: { lat: 28.0, lng: 84.63 },
  Kaski: { lat: 28.21, lng: 83.99 },
  Lamjung: { lat: 28.23, lng: 84.38 },
  Manang: { lat: 28.67, lng: 84.02 },
  Mustang: { lat: 28.78, lng: 83.72 },
  Myagdi: { lat: 28.35, lng: 83.57 },
  Nawalpur: { lat: 27.7, lng: 84.12 },
  Parbat: { lat: 28.23, lng: 83.68 },
  Syangja: { lat: 28.1, lng: 83.87 },
  Tanahun: { lat: 27.92, lng: 84.25 },

  // Lumbini
  Arghakhanchi: { lat: 27.95, lng: 83.18 },
  Banke: { lat: 28.05, lng: 81.62 },
  Bardiya: { lat: 28.23, lng: 81.35 },
  Dang: { lat: 28.03, lng: 82.3 },
  Gulmi: { lat: 28.07, lng: 83.3 },
  Kapilvastu: { lat: 27.55, lng: 83.05 },
  Parasi: { lat: 27.53, lng: 83.67 },
  Palpa: { lat: 27.87, lng: 83.55 },
  Pyuthan: { lat: 28.1, lng: 82.85 },
  Rolpa: { lat: 28.28, lng: 82.63 },
  "Rukum East": { lat: 28.45, lng: 82.75 },
  Rupandehi: { lat: 27.7, lng: 83.45 },

  // Karnali
  Dailekh: { lat: 28.84, lng: 81.71 },
  Dolpa: { lat: 29.18, lng: 82.9 },
  Humla: { lat: 29.97, lng: 81.85 },
  Jajarkot: { lat: 28.85, lng: 82.2 },
  Jumla: { lat: 29.28, lng: 82.18 },
  Kalikot: { lat: 29.15, lng: 81.62 },
  Mugu: { lat: 29.55, lng: 82.15 },
  "Rukum West": { lat: 28.63, lng: 82.48 },
  Salyan: { lat: 28.37, lng: 82.17 },
  Surkhet: { lat: 28.6, lng: 81.62 },

  // Sudurpashchim
  Achham: { lat: 29.05, lng: 81.3 },
  Baitadi: { lat: 29.45, lng: 80.55 },
  Bajhang: { lat: 29.55, lng: 81.2 },
  Bajura: { lat: 29.5, lng: 81.45 },
  Dadeldhura: { lat: 29.3, lng: 80.58 },
  Darchula: { lat: 29.85, lng: 80.5 },
  Doti: { lat: 29.27, lng: 80.9 },
  Kailali: { lat: 28.7, lng: 80.6 },
  Kanchanpur: { lat: 28.96, lng: 80.18 },
};
