/**
 * Which region and district of Uzbekistan a map point is in, found on the device from the borders on OpenStreetMap
 * (src/data/uz-places.json, built by scripts/build-uz-places.mjs). No map key and no outside service is asked.
 */
import { regionNames, type RegionCode } from "./delivery";
import { cities, distanceKm } from "./locations";

type Locale = "uz" | "ru" | "en";
type Place = { uz: string; ru: string; city: boolean; region: RegionCode; lines: number[] };
/** Each line is [lon, lat, dlon, dlat, …] in ten-thousandths of a degree, each point from the last. */
export type UzMap = { lines: number[][]; regions: { region: RegionCode; lines: number[] }[]; places: Place[] };
/** What the address form fills in; `town` is empty where the map knows only the region. */
export type PointPlace = { region: RegionCode; town: string; label: string };

const UNIT = 1e4;
/** A point this close to a border but in no district (a gap, a river) belongs to the nearest one. */
const NEAR_KM = 2;
/** Jizzax city is a gap between districts on the map: a point there this close to its centre is in the city. */
const CITY_KM = 12;
/** Urganch and Termiz have no border of their own, their districts cover them: this close to the centre it is the city. */
const CENTRE_KM = 3;
const BORDERLESS = ["urganch", "termiz"];

/** Even-odd rule over all border lines, so a city cut out of its district is not in the district. */
function contains(map: UzMap, indexes: number[], x: number, y: number): boolean {
  let inside = false;
  for (const index of indexes) {
    const line = map.lines[index];
    let ax = line[0], ay = line[1];
    for (let i = 2; i < line.length; i += 2) {
      const bx = ax + line[i], by = ay + line[i + 1];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
      ax = bx; ay = by;
    }
  }
  return inside;
}

/** Kilometres from a point to the nearest of these lines (flat-earth, fine for a few kilometres). */
function borderKm(map: UzMap, indexes: number[], x: number, y: number): number {
  const ky = 111.2 / UNIT, kx = ky * Math.cos(y / UNIT * Math.PI / 180);
  let best = Infinity;
  for (const index of indexes) {
    const line = map.lines[index];
    let ax = (line[0] - x) * kx, ay = (line[1] - y) * ky;
    for (let i = 2; i < line.length; i += 2) {
      const dx = line[i] * kx, dy = line[i + 1] * ky, length = dx * dx + dy * dy;
      const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
      ax += dx; ay += dy;
    }
  }
  return best;
}

const capitals = { TASHKENT_CITY: "tashkent", NAMANGAN: "namangan" } as const;

/** "Vobkent tumani", "Chirchiq shahri"; a district inside a city says so: "Toshkent, Chilonzor tumani". */
function describe(place: Place, locale: Locale): PointPlace {
  const own = locale === "ru" ? (place.city ? `г. ${place.ru}` : `${place.ru} район`)
    : locale === "en" ? `${place.uz} ${place.city ? "city" : "district"}`
    : `${place.uz} ${place.city ? "shahri" : "tumani"}`;
  const inCity = place.region === "TASHKENT_CITY" ? capitals.TASHKENT_CITY : place.region === "NAMANGAN" && ["Davlatobod", "Yangi Namangan"].includes(place.uz) ? capitals.NAMANGAN : null;
  const city = inCity && cities.find(item => item.id === inCity);
  const town = city ? `${city.name[locale]}, ${own}` : own;
  return { region: place.region, town, label: place.region === "TASHKENT_CITY" ? town : `${regionNames[locale][place.region]}, ${town}` };
}

export function placeAt(map: UzMap, lat: number, lon: number, locale: Locale): PointPlace | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const x = lon * UNIT, y = lat * UNIT;
  const asCity = (city: (typeof cities)[number]) => describe({ uz: city.name.uz, ru: city.name.ru, city: true, region: city.region, lines: [] }, locale);
  const centre = cities.find(item => BORDERLESS.includes(item.id) && distanceKm(lat, lon, item.lat, item.lon) <= CENTRE_KM);
  if (centre) return asCity(centre);
  const inside = map.places.find(place => contains(map, place.lines, x, y));
  if (inside) return describe(inside, locale);
  const region = map.regions.find(item => contains(map, item.lines, x, y))?.region;
  const city = region && cities.find(item => item.region === region && distanceKm(lat, lon, item.lat, item.lon) <= CITY_KM);
  if (city) return asCity(city);
  let best: Place | null = null, bestKm = NEAR_KM;
  for (const place of map.places) {
    const km = borderKm(map, place.lines, x, y);
    if (km < bestKm) { best = place; bestKm = km; }
  }
  if (best) return describe(best, locale);
  return region ? { region, town: "", label: regionNames[locale][region] } : null;
}

let loading: Promise<UzMap> | null = null;
/** The borders are fetched once, and only when a map is opened. */
export function loadUzMap(): Promise<UzMap> {
  loading ??= import("@/data/uz-places.json").then(file => file.default as UzMap, error => { loading = null; throw error; });
  return loading;
}
