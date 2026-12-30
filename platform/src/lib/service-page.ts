// The /services page: chip order, search, the "what we solve" list, FAQ and tools. Pure, so it is tested alone.
import { serviceText, type ServiceCard, type ServiceLocale } from "./service-catalog";

type Text = Record<ServiceLocale, string>;

/** The page's chips in this order; a category staff add later comes after them. */
export const CHIP_ORDER = ["xavfsizlik", "tarmoq", "kompyuter", "server", "audit"];

export function orderedCategories(categories: { slug: string; name: string }[]): { slug: string; name: string }[] {
  const rank = (slug: string) => { const index = CHIP_ORDER.indexOf(slug); return index < 0 ? CHIP_ORDER.length : index; };
  return [...categories].sort((a, b) => rank(a.slug) - rank(b.slug));
}

const fold = (text: string) => text.toLowerCase().replace(/[‘’ʻʼ`']/g, "'").replace(/\s+/g, " ").trim();

/** Services whose name or description (in any language) contains every typed word. */
export function searchServices<T extends Pick<ServiceCard, "name" | "description" | "translations">>(services: T[], query: string): T[] {
  const words = fold(query).split(" ").filter(Boolean);
  if (!words.length) return services;
  return services.filter((service) => {
    const haystack = fold((["uz", "ru", "en"] as const).map((locale) => { const text = serviceText(service, locale); return `${text.name} ${text.description}`; }).join(" "));
    return words.every((word) => haystack.includes(word));
  });
}

/**
 * A description split for the details sheet: the first sentence leads; what follows it, separated by ";", is the
 * list of what the service includes. A one-sentence description has no list.
 */
export function serviceIncludes(description: string): { lead: string; items: string[] } {
  const clean = description.replace(/\s+/g, " ").trim();
  const match = clean.match(/^(.+?[.!?])\s+(.+)$/);
  if (!match) return { lead: clean, items: [] };
  const items = match[2].split(";").map((item) => item.trim().replace(/\.$/, "")).filter(Boolean);
  return items.length > 1 ? { lead: match[1], items: items.map((item) => item.charAt(0).toUpperCase() + item.slice(1)) } : { lead: clean, items: [] };
}

/**
 * "What we solve": problems in the customer's words. Each leads to a service (added to the cart) or, when that
 * service is not on the site, to its chip. The ids match the old cards' anchors (#need-wifi …) used by search.
 */
export const serviceProblems: { id: string; text: Text; service: string; category: string }[] = [
  { id: "wifi", service: "ofis-tarmogi-va-wifi", category: "tarmoq", text: { uz: "Wi-Fi ba’zi xonalarda ishlamaydi", ru: "Wi-Fi не ловит в некоторых комнатах", en: "Wi-Fi does not reach some rooms" } },
  { id: "internet", service: "tarmoq-sozlash", category: "tarmoq", text: { uz: "Internet tez-tez uziladi", ru: "Интернет часто пропадает", en: "The internet keeps dropping" } },
  { id: "cctv", service: "videokuzatuv", category: "xavfsizlik", text: { uz: "Kameralar yozmayapti yoki kamera kerak", ru: "Камеры не пишут или нужны камеры", en: "Cameras are not recording, or I need cameras" } },
  { id: "access", service: "kirish-nazorati", category: "xavfsizlik", text: { uz: "Eshikka kirishni nazorat qilish kerak", ru: "Нужен контроль доступа на дверь", en: "I need access control on a door" } },
  { id: "pc", service: "kompyuter-va-ofis-texnikasi", category: "kompyuter", text: { uz: "Kompyuter sekin yoki printer ishlamaydi", ru: "Компьютер тормозит или не печатает принтер", en: "The computer is slow or the printer will not print" } },
  { id: "office", service: "tarmoq-uskunalarini-ornatish", category: "tarmoq", text: { uz: "Yangi ofis ochyapman", ru: "Открываю новый офис", en: "I am opening a new office" } },
  { id: "support", service: "oylik-it-yordam", category: "kompyuter", text: { uz: "Doimiy IT yordam kerak", ru: "Нужна постоянная IT-поддержка", en: "I need ongoing IT support" } },
  { id: "advice", service: "mutaxassis-chaqirish", category: "", text: { uz: "Nima kerakligini bilmayman", ru: "Не знаю, что нужно", en: "I am not sure what I need" } }
];

/**
 * A tapped problem: its service goes into the cart only when it is not there yet (tapping again never raises the
 * count), and the specialist call is offered only when the call is not in the cart and was not what was tapped.
 */
export function solveOutcome(serviceInCart: boolean, callInCart: boolean, isCall: boolean): { add: boolean; already: boolean; offerCall: boolean } {
  return { add: !serviceInCart, already: serviceInCart, offerCall: !isCall && !callInCart };
}

/** Answers only what the site really does: prices from the cards, the visit time the customer picks, the payment ways at checkout. */
export const serviceFaq: Record<ServiceLocale, [string, string][]> = {
  uz: [
    ["Narx qanday belgilanadi?", "Kartada boshlang‘ich narx ko‘rsatiladi. Narxi yozilmagan xizmatda “Narx kelishiladi” turadi. Yakuniy narx obyekt ko‘rilib, ish hajmi kelishilgandan so‘ng aytiladi."],
    ["Mutaxassis qachon keladi?", "Buyurtmani rasmiylashtirishda qulay kun va vaqt oralig‘ini o‘zingiz tanlaysiz."],
    ["To‘lov qanday qilinadi?", "To‘lov usulini rasmiylashtirishda tanlaysiz: mutaxassis kelganda naqd yoki u yerda ko‘rsatilgan boshqa usul."],
    ["Kafolat bormi?", "Qabul qilish mezonlari, kafolat va keyingi yordam shartlari ish boshlanishidan oldin yozma taklifda kelishiladi."],
    ["Narx kelishilgandan keyin o‘zgarishi mumkinmi?", "Kelishilgan narx kelishilgan ish hajmiga tegishli. Ish hajmi o‘zgarsa, yangi narx ish boshlanishidan oldin siz bilan kelishiladi."],
    ["Uskunani albatta sizdan olishim kerakmi?", "Yo‘q. Mavjud yoki boshqa joydan olingan uskunaning mosligi avval tekshiriladi."]
  ],
  ru: [
    ["Как определяется цена?", "На карточке указана начальная цена. Если цены нет, написано «Цена договорная». Итоговая цена называется после осмотра объекта и согласования объёма работ."],
    ["Когда приедет специалист?", "Удобный день и интервал времени вы выбираете сами при оформлении заказа."],
    ["Как оплатить?", "Способ оплаты выбирается при оформлении: наличными при приезде специалиста или другим указанным там способом."],
    ["Есть ли гарантия?", "Критерии приёмки, гарантия и дальнейшая поддержка согласуются в письменном предложении до начала работ."],
    ["Может ли цена измениться после согласования?", "Согласованная цена относится к согласованному объёму работ. Если объём меняется, новая цена согласуется с вами до начала работ."],
    ["Оборудование нужно покупать у вас?", "Нет. Совместимость существующего или купленного в другом месте оборудования проверяется заранее."]
  ],
  en: [
    ["How is the price set?", "The card shows a starting price. A service without one says “Price agreed”. The final price is given after the site is inspected and the scope of work is agreed."],
    ["When does the specialist come?", "You pick a convenient day and time window yourself when you check out."],
    ["How do I pay?", "You choose how to pay at checkout: cash when the specialist arrives, or another way listed there."],
    ["Is there a warranty?", "Acceptance criteria, warranty and follow-up support are agreed in a written proposal before work starts."],
    ["Can the price change after it is agreed?", "The agreed price covers the agreed scope of work. If the scope changes, a new price is agreed with you before the work starts."],
    ["Must I buy equipment from you?", "No. Existing or externally purchased equipment is checked for compatibility first."]
  ]
};

/** Free tools that already exist on the site. */
export const serviceTools: { href: string; icon: "clipboard" | "shield" | "receipt"; title: Text; text: Text }[] = [
  { href: "/estimate", icon: "clipboard",
    title: { uz: "Smeta kalkulyatori", ru: "Калькулятор сметы", en: "Estimate calculator" },
    text: { uz: "Tarmoq, Wi-Fi va videokuzatuv uchun dastlabki uskunalar ro‘yxati.", ru: "Предварительный список оборудования для сети, Wi-Fi и видеонаблюдения.", en: "A first equipment list for a network, Wi-Fi and video surveillance." } },
  { href: "/security-check", icon: "shield",
    title: { uz: "Xavfsizlik bo‘yicha 10 ta savol", ru: "10 вопросов о безопасности", en: "10 security questions" },
    text: { uz: "Kompaniyangiz qanchalik himoyalanganini bilib oling.", ru: "Узнайте, насколько защищена ваша компания.", en: "See how well your company is protected." } },
  { href: "/sample-report", icon: "receipt",
    title: { uz: "Audit hisoboti namunasi", ru: "Пример отчёта аудита", en: "Sample audit report" },
    text: { uz: "Audit natijasi qanday ko‘rinishini oldindan ko‘ring.", ru: "Посмотрите заранее, как выглядит результат аудита.", en: "See what an audit result looks like." } }
];
