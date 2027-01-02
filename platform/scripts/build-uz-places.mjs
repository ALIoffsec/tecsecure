/**
 * Builds src/data/uz-places.json (which region and district a map point is in) from OpenStreetMap (ODbL):
 *   node scripts/build-uz-places.mjs <file>
 * The file is the Overpass answer to
 *   [out:json];area["ISO3166-1"="UZ"][admin_level=2]->.u;relation(area.u)[boundary=administrative][admin_level~"^(4|6)$"];out geom;
 * A border between two districts is one line both point at, so it is stored once and simplified the same for both.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const REGIONS = { "UZ-AN": "ANDIJAN", "UZ-NG": "NAMANGAN", "UZ-FA": "FERGANA", "UZ-QR": "KARAKALPAKSTAN", "UZ-XO": "KHOREZM", "UZ-NW": "NAVOI", "UZ-SU": "SURKHANDARYA", "UZ-SA": "SAMARKAND", "UZ-TO": "TASHKENT_REGION", "UZ-SI": "SYRDARYA", "UZ-JI": "JIZZAKH", "UZ-BU": "BUKHARA", "UZ-QA": "KASHKADARYA", "UZ-TK": "TASHKENT_CITY" };
/** Names mistyped or written another way on the map. */
const UZ = { Moynoq: "Mo‘ynoq", Kegeili: "Kegeyli", Showot: "Shovot", Qoshkopir: "Qo‘shko‘pir", Shayhontohur: "Shayxontohur", Ugrut: "Urgut", Toyloq: "Tayloq", "Past Darg‘om": "Pastdarg‘om", "Bozataw rayonı": "Bo‘zatov", Yuqorichirchiq: "Yuqori Chirchiq", "O‘rtachirchiq": "O‘rta Chirchiq", Quyichirchiq: "Quyi Chirchiq", "Nurafshon (Toytepa)": "Nurafshon", "Yangi hayot": "Yangihayot", "Nukus shahri hokimiyati": "Nukus" };
const RU = { "Бектимирский": "Бектемирский", "Шараф Рашидов": "Шараф-Рашидовский", "Нукусский горхокимият": "Нукус", "Нурафшан (Тойтепа)": "Нурафшан", "Паст Даргамский": "Пастдаргомский", "Бозатауский": "Бозатауский", "Кошрабатский": "Кошрабадский", "Канликульский": "Канлыкульский", "Рамитанский": "Ромитанский", "Джандарский": "Жондорский", "Юкарычирчикский": "Юкоричирчикский" };
const DISTRICT_WITHOUT_WORD = new Set(["Bozataw rayonı"]);

const SCALE = 1e4, TOLERANCE = 0.0002; // about 10 m and 20 m
const elements = JSON.parse(readFileSync(process.argv[2], "utf8")).elements.filter(item => item.tags["ISO3166-2"] || / (район|горхокимият)$/.test(item.tags["name:ru"] ?? "") || /shahri$|^(Angren|Bekobod|Ohangaron|Nurafshon.*)$/.test(item.tags["name:uz"] ?? item.tags.name));

function simplify(points) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)], dx = b.lon - a.lon, dy = b.lat - a.lat, length = Math.hypot(dx, dy);
  let far = 0, at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const px = points[i].lon - a.lon, py = points[i].lat - a.lat;
    const away = length ? Math.abs(px * dy - py * dx) / length : Math.hypot(px, py);
    if (away > far) { far = away; at = i; }
  }
  return far <= TOLERANCE ? [a, b] : [...simplify(points.slice(0, at + 1)).slice(0, -1), ...simplify(points.slice(at))];
}

const lines = [], lineOf = new Map();
function lineIndexes(item) {
  return item.members.filter(member => member.type === "way" && ["outer", "inner", ""].includes(member.role)).map(way => {
    if (!lineOf.has(way.ref)) {
      const out = []; let x = 0, y = 0;
      for (const { lon, lat } of simplify(way.geometry)) {
        const nx = Math.round(lon * SCALE), ny = Math.round(lat * SCALE);
        if (out.length && nx === x && ny === y) continue;
        out.push(nx - x, ny - y); x = nx; y = ny;
      }
      lineOf.set(way.ref, lines.push(out) - 1);
    }
    return lineOf.get(way.ref);
  });
}
function inside(indexes, px, py) {
  let odd = false;
  for (const index of indexes) {
    const line = lines[index]; let ax = line[0], ay = line[1];
    for (let i = 2; i < line.length; i += 2) {
      const bx = ax + line[i], by = ay + line[i + 1];
      if ((ay > py) !== (by > py) && px < (bx - ax) * (py - ay) / (by - ay) + ax) odd = !odd;
      ax = bx; ay = by;
    }
  }
  return odd;
}

const regions = elements.filter(item => item.tags.admin_level === "4").map(item => ({ region: REGIONS[item.tags["ISO3166-2"]], lines: lineIndexes(item) }));
const places = elements.filter(item => item.tags.admin_level === "6").map(item => {
  const full = (item.tags["name:uz"] ?? item.tags.name).replace(/[ʻ'`’‘ʼ]/g, "‘"), ruFull = item.tags["name:ru"] ?? item.tags.name;
  const city = !/ tumani$/i.test(full) && !DISTRICT_WITHOUT_WORD.has(full);
  const uz = full.replace(/ (tumani|shahri)$/i, ""), ru = ruFull.replace(/ район$/, "");
  const own = lineIndexes(item), { minlat, maxlat, minlon, maxlon } = item.bounds, votes = {};
  for (let i = 0.5; i < 25; i++) for (let j = 0.5; j < 25; j++) {
    const x = (minlon + (maxlon - minlon) * i / 25) * SCALE, y = (minlat + (maxlat - minlat) * j / 25) * SCALE;
    if (!inside(own, x, y)) continue;
    // Karakalpakstan is the one region the query does not return.
    const region = regions.find(candidate => inside(candidate.lines, x, y))?.region ?? "KARAKALPAKSTAN";
    votes[region] = (votes[region] ?? 0) + 1;
  }
  const region = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!region) throw new Error(`No region for ${full}`);
  return { uz: UZ[uz] ?? uz.replace(/Ellikqal‘a/, "Ellikqal’a").replace(/Tuproqqal‘a/, "Tuproqqal’a"), ru: uz === "Xiva" && city ? "Хива" : RU[ru] ?? ru, city, region, lines: own };
});
// A city may lie on top of the district around it, so cities are looked at first.
places.sort((a, b) => Number(b.city) - Number(a.city));
mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/uz-places.json", JSON.stringify({ lines, regions, places }) + "\n");
const by = {}; for (const place of places) (by[place.region] ??= []).push(place.uz + (place.city ? "*" : "") + "/" + place.ru);
for (const [region, list] of Object.entries(by)) console.log(region, list.length, list.join(", "));
console.log(places.length, "places,", lines.length, "lines,", lines.reduce((sum, line) => sum + line.length / 2, 0), "points");
