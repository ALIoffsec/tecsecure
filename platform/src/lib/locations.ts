/**
 * The cities a visitor can pick as "my location" on the home page, each in one of the delivery regions
 * (lib/delivery.ts), with its centre's coordinates so "find my location" can pick the nearest city on the
 * device itself: the coordinates never leave the browser. Pure, tested alone (locations.test.ts).
 */
import type { RegionCode } from "./delivery";

type Locale = "uz" | "ru" | "en";
export type City = { id: string; region: RegionCode; lat: number; lon: number; name: Record<Locale, string> };

export const cities: City[] = [
  { id: "tashkent", region: "TASHKENT_CITY", lat: 41.2995, lon: 69.2401, name: { uz: "Toshkent", ru: "Ташкент", en: "Tashkent" } },
  { id: "nurafshon", region: "TASHKENT_REGION", lat: 41.0167, lon: 69.3417, name: { uz: "Nurafshon", ru: "Нурафшан", en: "Nurafshon" } },
  { id: "chirchiq", region: "TASHKENT_REGION", lat: 41.4689, lon: 69.5822, name: { uz: "Chirchiq", ru: "Чирчик", en: "Chirchiq" } },
  { id: "olmaliq", region: "TASHKENT_REGION", lat: 40.8447, lon: 69.5983, name: { uz: "Olmaliq", ru: "Алмалык", en: "Olmaliq" } },
  { id: "angren", region: "TASHKENT_REGION", lat: 41.0167, lon: 70.1436, name: { uz: "Angren", ru: "Ангрен", en: "Angren" } },
  { id: "andijon", region: "ANDIJAN", lat: 40.7821, lon: 72.3442, name: { uz: "Andijon", ru: "Андижан", en: "Andijan" } },
  { id: "buxoro", region: "BUKHARA", lat: 39.7747, lon: 64.4286, name: { uz: "Buxoro", ru: "Бухара", en: "Bukhara" } },
  { id: "fargona", region: "FERGANA", lat: 40.3864, lon: 71.7864, name: { uz: "Farg‘ona", ru: "Фергана", en: "Fergana" } },
  { id: "qoqon", region: "FERGANA", lat: 40.5286, lon: 70.9425, name: { uz: "Qo‘qon", ru: "Коканд", en: "Kokand" } },
  { id: "margilon", region: "FERGANA", lat: 40.4711, lon: 71.7247, name: { uz: "Marg‘ilon", ru: "Маргилан", en: "Margilan" } },
  { id: "jizzax", region: "JIZZAKH", lat: 40.1158, lon: 67.8422, name: { uz: "Jizzax", ru: "Джизак", en: "Jizzakh" } },
  { id: "urganch", region: "KHOREZM", lat: 41.55, lon: 60.6333, name: { uz: "Urganch", ru: "Ургенч", en: "Urgench" } },
  { id: "xiva", region: "KHOREZM", lat: 41.3783, lon: 60.3639, name: { uz: "Xiva", ru: "Хива", en: "Khiva" } },
  { id: "namangan", region: "NAMANGAN", lat: 40.9983, lon: 71.6726, name: { uz: "Namangan", ru: "Наманган", en: "Namangan" } },
  { id: "navoiy", region: "NAVOI", lat: 40.0844, lon: 65.3792, name: { uz: "Navoiy", ru: "Навои", en: "Navoi" } },
  { id: "zarafshon", region: "NAVOI", lat: 41.5833, lon: 64.2, name: { uz: "Zarafshon", ru: "Зарафшан", en: "Zarafshan" } },
  { id: "qarshi", region: "KASHKADARYA", lat: 38.8606, lon: 65.7891, name: { uz: "Qarshi", ru: "Карши", en: "Karshi" } },
  { id: "shahrisabz", region: "KASHKADARYA", lat: 39.0578, lon: 66.8342, name: { uz: "Shahrisabz", ru: "Шахрисабз", en: "Shahrisabz" } },
  { id: "nukus", region: "KARAKALPAKSTAN", lat: 42.4531, lon: 59.6103, name: { uz: "Nukus", ru: "Нукус", en: "Nukus" } },
  { id: "samarqand", region: "SAMARKAND", lat: 39.6542, lon: 66.9597, name: { uz: "Samarqand", ru: "Самарканд", en: "Samarkand" } },
  { id: "kattaqorgon", region: "SAMARKAND", lat: 39.8989, lon: 66.2561, name: { uz: "Kattaqo‘rg‘on", ru: "Каттакурган", en: "Kattakurgan" } },
  { id: "guliston", region: "SYRDARYA", lat: 40.4897, lon: 68.7842, name: { uz: "Guliston", ru: "Гулистан", en: "Gulistan" } },
  { id: "termiz", region: "SURKHANDARYA", lat: 37.2242, lon: 67.2783, name: { uz: "Termiz", ru: "Термез", en: "Termez" } },
  { id: "denov", region: "SURKHANDARYA", lat: 38.2667, lon: 67.9, name: { uz: "Denov", ru: "Денау", en: "Denau" } }
];

export const defaultCityId = "tashkent";

export function cityById(id: string | null | undefined): City | null {
  return cities.find(city => city.id === id) ?? null;
}

/** Great-circle distance in kilometres. */
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = (deg: number) => deg * Math.PI / 180;
  const dLat = rad(bLat - aLat), dLon = rad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The nearest listed city to a point, or null when the point is far outside the country (over 300 km from any city). */
export function nearestCity(lat: number, lon: number): City | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  let best: City | null = null;
  let bestKm = Infinity;
  for (const city of cities) {
    const km = distanceKm(lat, lon, city.lat, city.lon);
    if (km < bestKm) { best = city; bestKm = km; }
  }
  return bestKm <= 300 ? best : null;
}

/** Cities whose name (in any language) or region contains the text; all of them for an empty text. */
export function searchCities(query: string, regionName: (region: RegionCode) => string): City[] {
  const text = query.trim().toLocaleLowerCase();
  if (!text) return cities;
  return cities.filter(city => [...Object.values(city.name), regionName(city.region)].some(name => name.toLocaleLowerCase().includes(text)));
}
