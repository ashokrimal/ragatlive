/**
 * City and district for display. When the city has the same name as the
 * district (for example Kathmandu), print the name once.
 */
export function formatPlace(city: string, district: string): string {
  const cleanCity = city.trim();
  const cleanDistrict = district.trim();
  if (!cleanCity) return cleanDistrict;
  if (!cleanDistrict) return cleanCity;
  if (cleanCity.toLowerCase() === cleanDistrict.toLowerCase()) return cleanCity;
  return `${cleanCity}, ${cleanDistrict}`;
}
