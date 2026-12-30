import assert from "node:assert/strict";
import test from "node:test";
import { servicePicture, themePictures } from "./theme-pictures";

const product = (name: string, imageId: string, slug: string) => ({ name, imageId, category: { name: slug, slug } });
const pictures = themePictures([
  product("IP kamera Hikvision", "cam", "kameralar"), product("PTZ kamera", "ptz", "kameralar"), product("Telekommunikatsiya shkafi 42 U", "rack", "tarmoq"),
  product("PoE kommutator 24", "switch", "kommutatorlar"), product("Wi-Fi router Cudy", "router", "tarmoq"), product("Yuzni aniqlash terminali", "face", "face-id")
]);
const show = (name: string, imageId: string | null = null) => { const found = servicePicture({ name, imageId }, pictures); return "imageId" in found ? found.imageId : found.drawing; };

test("each category shows its dearest product, the fullest category first", () => {
  assert.deepEqual(pictures.categories.slice(0, 2).map(item => item.imageId), ["cam", "rack"]);
  assert.equal(pictures.categories.length, 4);
});

test("every service of the live site gets a picture that shows what it is", () => {
  const expected: Record<string, string> = {
    "Videokuzatuv": "cam", "Ofis tarmog‘i va Wi-Fi": "router", "Tarmoqni sozlash: LAN, WAN, Wi-Fi, VPN": "switch", "Kirishni nazorat qilish tizimlari": "face",
    "Server va tarmoq uskunalarini o‘rnatish": "rack", "Serverlar: Linux, Windows, DNS, e-mail, AD": "laptop", "Kiberxavfsizlik auditi": "shield", "IT infratuzilmasi auditi": "chart",
    "Oracle va MySQL bazalari": "database", "Texnik topshiriq va loyiha hujjatlari": "document", "Videokonferensiya tizimlari": "meeting", "IP-telefoniya": "phone",
    "Kompyuter, printer va ofis texnikasi": "printer", "Oylik IT yordam": "support"
  };
  for (const [name, picture] of Object.entries(expected)) assert.equal(show(name), picture, name);
});

test("a picture uploaded by staff wins, and an empty shop still gets drawings", () => {
  assert.equal(show("Videokuzatuv", "mine"), "mine");
  assert.deepEqual(servicePicture({ name: "Videokuzatuv", imageId: null }, themePictures([])), { drawing: "laptop" });
});
