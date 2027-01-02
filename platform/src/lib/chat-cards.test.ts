import assert from "node:assert/strict";
import test from "node:test";
import { isCardPath, splitChatMessage } from "./chat-cards";

test("links on their own line become cards and take their name along", () => {
  const body = "Mana ikkita variant.\n\nIP kamera A:\nhttps://tecsecure.uz/products/a-1\nLinux asoslari:\nhttps://tecsecure.uz/learning/modules/linux-fundamentals\n\nOperatorga yetkazdim.";
  assert.deepEqual(splitChatMessage(body), {
    text: "Mana ikkita variant.\n\nOperatorga yetkazdim.",
    cards: [{ path: "/products/a-1", label: "IP kamera A" }, { path: "/learning/modules/linux-fundamentals", label: "Linux asoslari" }]
  });
});

test("other links and links inside a sentence stay in the text", () => {
  for (const body of ["Savat: https://tecsecure.uz/cart", "https://tecsecure.uz/cart", "Buni ko‘ring https://tecsecure.uz/products/a-1 yaxshi", "https://evil.example/products/a-1", "Oddiy matn"]) {
    assert.deepEqual(splitChatMessage(body), { text: body, cards: [] });
  }
});

test("one page is shown once, and only known kinds of pages are cards", () => {
  assert.equal(splitChatMessage("https://tecsecure.uz/products/a\nhttps://tecsecure.uz/products/a").cards.length, 1);
  assert.equal(isCardPath("/admin/products"), false);
  assert.equal(isCardPath("/products/../admin"), false);
  assert.equal(isCardPath("/services/cart-x"), true);
});
