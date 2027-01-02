import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cities } from "./locations";
import { regionCodes } from "./delivery";
import { placeAt, type UzMap } from "./uz-places";

const map = JSON.parse(readFileSync("src/data/uz-places.json", "utf8")) as UzMap;
const label = (lat: number, lon: number) => placeAt(map, lat, lon, "uz")?.label ?? null;

test("every city of the home page is found in its own region, and by its own name", () => {
  for (const city of cities) {
    const place = placeAt(map, city.lat, city.lon, "uz");
    assert.equal(place?.region, city.region, city.id);
    assert.ok(place?.town.startsWith(city.name.uz), `${city.id}: ${place?.town}`);
  }
  for (const region of regionCodes) assert.ok(map.places.some(place => place.region === region), region);
});

test("known points give their region and district", () => {
  assert.equal(label(40.0253, 64.5169), "Buxoro viloyati, Vobkent tumani");
  assert.equal(label(41.3665, 69.2887), "Toshkent, Yunusobod tumani");
  assert.equal(label(41.2215, 69.2205), "Toshkent, Sergeli tumani");
  assert.equal(label(40.0844, 65.3792), "Navoiy viloyati, Navoiy shahri");
  assert.equal(placeAt(map, 40.0253, 64.5169, "ru")?.town, "Вабкентский район");
  assert.equal(placeAt(map, 40.0253, 64.5169, "en")?.town, "Vobkent district");
});

test("points abroad have no place, even just across the border", () => {
  for (const [lat, lon] of [[51.5, -0.1], [42.32, 69.59], [40.28, 69.62], [40.53, 72.8], [Number.NaN, 69]]) assert.equal(label(lat, lon), null);
});
