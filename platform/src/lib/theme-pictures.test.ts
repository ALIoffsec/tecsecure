import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { staticPictures } from "./theme-picture-files";
import { servicePicture, themePictures, withoutRepeats } from "./theme-pictures";

const product = (name: string, imageId: string, slug: string, file?: string) => ({ name, imageId, file, category: { name: slug, slug } });
const shop = [
  product("Aqlli qulf", "lock", "aqlli-uy"), product("Domofon", "door", "domofonlar"),
  product("IP kamera Hikvision", "cam", "kameralar"), product("IP kamera Hikvision 2", "cam-copy", "kameralar", "cam"), product("IP kamera Dahua", "cam2", "kameralar"), product("PTZ kamera", "ptz", "kameralar"),
  product("Telekommunikatsiya shkafi 42 U", "rack", "tarmoq"), product("Telekommunikatsiya shkafi 24 U", "rack2", "tarmoq"), product("Wi-Fi router Cudy", "router", "tarmoq"), product("Patch panel", "panel", "tarmoq"),
  product("PoE kommutator 24", "switch", "kommutatorlar"), product("Yuzni aniqlash terminali", "face", "face-id")
];
const pictures = themePictures(shop, [], "aqlli-uy");
const show = (name: string, imageId: string | null = null) => { const found = servicePicture({ name, imageId }, pictures); return "imageId" in found ? found.imageId : "file" in found ? found.file : found.drawing; };
const all = (value: ReturnType<typeof themePictures>) => [value.hero, ...Object.values(value.services), ...value.categories.map(item => item.imageId)].filter((id): id is string => Boolean(id));

test("the first screen, services and categories never share a picture", () => {
  assert.equal(pictures.hero, "lock");
  const ids = all(pictures);
  assert.equal(new Set(ids).size, ids.length);
  // The second upload of the camera photo counts as the same picture; a kind not shown yet comes first.
  assert.equal(pictures.categories.find(item => item.slug === "kameralar")?.imageId, "ptz");
  assert.equal(pictures.categories.find(item => item.slug === "tarmoq")?.imageId, "panel");
});

test("photos other blocks show are left out, also when that empties a category", () => {
  const next = themePictures(shop, ["cam", "door", "lock"], "aqlli-uy");
  assert.equal(all(next).some(id => ["cam", "cam-copy", "door", "lock"].includes(id)), false);
  assert.equal(next.services.camera, "cam2");
  assert.equal(next.categories.some(item => item.slug === "domofonlar"), false);
});

test("a row keeps one product per photo", () => {
  assert.deepEqual(withoutRepeats([1, 2, 3, 4], item => ["a", "b", "a", undefined][item - 1]), [1, 2, 4]);
});

test("every service of the live site gets a picture that shows what it is", () => {
  const expected: Record<string, string> = {
    "Videokuzatuv": "cam", "Ofis tarmog‘i va Wi-Fi": "router", "Tarmoqni sozlash: LAN, WAN, Wi-Fi, VPN": "switch", "Kirishni nazorat qilish tizimlari": "face",
    "Server va tarmoq uskunalarini o‘rnatish": "rack", "Serverlar: Linux, Windows, DNS, e-mail, AD": "laptop", "Kiberxavfsizlik auditi": "shield", "IT infratuzilmasi auditi": "chart",
    "Oracle va MySQL bazalari": "database", "Texnik topshiriq va loyiha hujjatlari": "document", "Videokonferensiya tizimlari": "meeting", "IP-telefoniya": "phone",
    "Kompyuter, printer va ofis texnikasi": "printer", "Oylik IT yordam": "support"
  };
  for (const [name, picture] of Object.entries(expected)) assert.equal(show(name), picture, name);
  for (const { src } of Object.values(staticPictures)) assert.ok(existsSync(`public${src}`), src);
});

test("a picture uploaded by staff wins, and an empty shop still gets drawings", () => {
  assert.equal(show("Videokuzatuv", "mine"), "mine");
  assert.deepEqual(servicePicture({ name: "Videokuzatuv", imageId: null }, themePictures([])), { drawing: "laptop" });
});
