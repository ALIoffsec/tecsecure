import assert from "node:assert/strict";
import test from "node:test";
import { aiDefaults, contentNeeds, hidePersonal, inLanguage, jsonFrom, messageLocale, needsContent, numbersIn, oddPrice, parseAiSettings, replyProblem, unknownNumbers } from "./ai-rules";
import { prepareSearchDocument, rankForSentence } from "./search-text";

test("the helpers are off until someone turns them on, and broken settings mean off", () => {
  assert.equal(aiDefaults.chat, "OFF");
  assert.equal(aiDefaults.content, false);
  assert.deepEqual(parseAiSettings("{oops"), aiDefaults);
  assert.deepEqual(parseAiSettings('{"chat":"LOUD"}'), aiDefaults);
  assert.equal(parseAiSettings('{"chat":"AUTO"}').chat, "AUTO");
});

test("personal details are hidden, a budget is not", () => {
  const text = hidePersonal("Men Ali, +998 90 123-45-67, ali@mail.uz, @ali_uz, karta 8600 1234 5678 9012, budjet 5 000 000 so‘m");
  for (const secret of ["123-45", "ali@mail", "@ali_uz", "8600", "9012"]) assert.ok(!text.includes(secret), secret);
  assert.ok(text.includes("5 000 000"));
  assert.ok(!hidePersonal("901234567").includes("901234567"));
  assert.ok(!hidePersonal("pasport AB1234567").includes("1234567"));
});

test("numbers are read the same way however they are grouped", () => {
  assert.deepEqual(numbersIn("1 250 000 so‘m"), ["1250000"]);
  assert.deepEqual(numbersIn("1\u00a0250\u00a0000,50"), ["1250000"]);
  assert.deepEqual(numbersIn("1,250,000"), ["1250000"]);
  assert.deepEqual(numbersIn("2,8 mm va 4 MP"), ["2.8", "4"]);
  assert.deepEqual(unknownNumbers("4 MP, IP67, 30 m", ["4 MP kamera IP67"]), ["30"]);
});

test("a reply with a sum, a discount or a link the facts do not hold waits for a person", () => {
  const facts = "Kamera A: 450 000 so‘m. Kamera B: 45.5 USD";
  assert.equal(replyProblem("Kamera A narxi 450 000 so‘m.", facts), null);
  assert.equal(replyProblem("Kamera B narxi 45.5 USD, 2 ta kerakmi?", facts), null);
  assert.equal(replyProblem("Kamera A narxi 400 000 so‘m.", facts), "number");
  assert.equal(replyProblem("Narxi 45 USD.", facts), "number");
  assert.equal(replyProblem("Taxminan 1,5 mln bo‘ladi", facts), "number");
  assert.equal(replyProblem("Sizga 10% arzon", facts), "number");
  assert.equal(replyProblem("Sizga chegirma qilamiz", facts), "promise");
  assert.equal(replyProblem("Bu yerda: example.com", facts), "link");
  assert.equal(replyProblem(" ", facts), "empty");
  assert.equal(replyProblem("Nechta xonaga kamera kerak?", facts), null);
});

test("the language of a message and the model's JSON are recognised", () => {
  assert.equal(messageLocale("Сколько стоит камера?"), "ru");
  assert.equal(messageLocale("Камера қанча туради?"), "uz");
  for (const text of ["Салом, уйимга камера керак", "Канча туради?", "Дуконимга 4 та камера", "Урнатиб берасизми", "Камера олмокчиман"]) assert.equal(messageLocale(text), "uz", text);
  for (const text of ["Здравствуйте, нужна камера для дома", "Есть ли доставка в Самарканд?", "Камера на 4 канала, сколько долларов?", "Мне нужен учет и монтаж", "Посоветуйте недорогую камеру"]) assert.equal(messageLocale(text), "ru", text);
  assert.equal(messageLocale("how much is the camera"), "en");
  assert.equal(messageLocale("kamera qancha"), "uz");
  assert.deepEqual(jsonFrom('```json\n{"a":1}\n```'), { a: 1 });
  assert.equal(jsonFrom("no json"), null);
});

test("only missing texts are asked for, and a placeholder price is noticed", () => {
  const long = "a".repeat(200);
  const full = { ru: { name: "А", description: "Б" }, en: { name: "A", description: "B" } };
  assert.equal(needsContent(contentNeeds({ name: "X", description: long, translations: full })), false);
  assert.deepEqual(contentNeeds({ name: "X", description: "qisqa", translations: { ru: { name: "А" } } }), { uz: true, ruName: false, ruDescription: true, enName: true, enDescription: true });
  assert.equal(oddPrice(100, "USD"), true);
  assert.equal(oddPrice(45_00, "USD"), false);
  assert.equal(oddPrice(null, "USD"), false);
  assert.equal(oddPrice(450_000_00, "UZS"), false);
});

test("a whole question finds the right products in Uzbek and Russian", () => {
  const docs = [
    { id: "cam", doc: prepareSearchDocument({ title: "Hikvision DS-2CD1043 kamera", keywords: "Kameralar" }) },
    { id: "sw", doc: prepareSearchDocument({ title: "TP-Link kommutator 8 port", keywords: "Kommutatorlar" }) },
    { id: "cable", doc: prepareSearchDocument({ title: "UTP kabel", keywords: "Kabel" }) }
  ];
  assert.deepEqual(rankForSentence("Salom, hovliga kameralar kerak edi, qancha turadi?", docs, 5), ["cam"]);
  assert.equal(rankForSentence("Нужна камера hikvision", docs, 5)[0], "cam");
  assert.equal(rankForSentence("нужен коммутатор", docs, 5)[0], "sw");
  assert.deepEqual(rankForSentence("rahmat", docs, 5), []);
});

test("a discount, a free offer and a guarantee each need their own ground in the facts", () => {
  const facts = "Code YANGI20: 20% off the first purchase (chegirma), at most 200 000 so‘m";
  assert.equal(replyProblem("Birinchi xaridga 20% chegirma bor.", facts), null);
  assert.equal(replyProblem("Yetkazish bepul bo‘ladi.", facts), "promise");
  assert.equal(replyProblem("30% chegirma beramiz.", facts), "number");
  assert.equal(replyProblem("1080p kamera yetarli.", facts), null);
});

test("our own address may be named, another one may not", () => {
  assert.equal(replyProblem("Saytimiz tecsecure.uz, u yerdan tanlang.", ""), null);
  assert.equal(replyProblem("tecsecure.uz/products/yoq-narsa sahifasini oching", ""), "link");
  assert.equal(replyProblem("olx.uz dan oling", ""), "link");
  assert.equal(replyProblem("soxta-tecsecure.uz ga kiring", ""), "link");
});

test("in stock is said only when the facts say so, and the chat has its own faster model", () => {
  assert.equal(replyProblem("Bu kamera omborda bor.", "P1. Kamera | STOCK UNKNOWN, staff confirm it"), "promise");
  assert.equal(replyProblem("Bu kamera omborda bor.", "P1. Kamera | omborda bor"), null);
  assert.equal(parseAiSettings('{"chat":"DRAFT","model":"gemini-3.8-flash"}').chatModel, "gemini-3.5-flash-lite");
});

test("a Russian question is not answered in Uzbek", () => {
  assert.equal(inLanguage("Hovli uchun ColorVu kamerasi mos keladi.", "ru"), false);
  assert.equal(inLanguage("Для двора подойдёт Hikvision DS-2CD1027G2-L (ColorVu).", "ru"), true);
  assert.equal(inLanguage("Hovli uchun mos keladi.", "uz"), true);
});
