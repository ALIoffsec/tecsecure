import assert from "node:assert/strict";
import test from "node:test";
import { cities, cityById, defaultCityId, nearestCity, searchCities } from "./locations";
import { regionCodes, regionNames } from "./delivery";

test("every city sits in a delivery region and every region has a city", () => {
  for (const city of cities) assert.ok((regionCodes as readonly string[]).includes(city.region), city.id);
  for (const region of regionCodes) assert.ok(cities.some(city => city.region === region), region);
  assert.equal(new Set(cities.map(city => city.id)).size, cities.length);
  assert.equal(cityById(defaultCityId)?.name.uz, "Toshkent");
});

test("the nearest city is found on the device from coordinates", () => {
  assert.equal(nearestCity(41.31, 69.28)?.id, "tashkent");
  assert.equal(nearestCity(39.65, 66.97)?.id, "samarqand");
  assert.equal(nearestCity(42.46, 59.6)?.id, "nukus");
  assert.equal(nearestCity(40.39, 71.79)?.id, "fargona");
  // Far outside the country there is no answer rather than a wrong one.
  assert.equal(nearestCity(51.5, -0.12), null);
  assert.equal(nearestCity(Number.NaN, 69), null);
});

test("search finds a city by any of its names or by its region", () => {
  const name = (region: (typeof regionCodes)[number]) => regionNames.uz[region];
  assert.deepEqual(searchCities("самар", name).map(city => city.id), ["samarqand"]);
  assert.ok(searchCities("Surxondaryo", name).every(city => city.region === "SURKHANDARYA"));
  assert.equal(searchCities("", name).length, cities.length);
});
