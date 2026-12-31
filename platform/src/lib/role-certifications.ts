/**
 * The four role-based practical certificates (a proposal for the owner, see the report). Each one
 * merges several of the older test exams, asks for the role's modules and labs first, and is earned
 * with a multi-day hands-on exam plus a written report graded by staff. The older test exams stay as
 * preparation; certificates already issued from them keep working as "previous programme".
 * Pure data and helpers, tested alone.
 */
import { z } from "zod";
import { ART_THEMES, type ArtTheme } from "./certificate-art";
import { soloTicketTec } from "./practice-perks";

export type Locale3 = { uz: string; ru: string; en: string };
export type RoleCertSlug = "tcna" | "tcsa" | "tcpt" | "tcsd";

/** What the code ships for each certificate; staff edits (lib/role-certifications-server.ts) override it. */
type RoleCertificationSeed = {
  slug: RoleCertSlug;
  acronym: string;
  title: Locale3;
  role: Locale3;
  proves: Locale3[];
  exam: { days: number; tasks: Locale3; deliverable: Locale3 };
  requiredModules: string[];
  requiredLabs: string[];
  /** The older test exams this certificate replaces (their certificates stay valid). */
  legacyExams: string[];
};

/** A certificate as the site shows it: the seed plus everything staff can edit. */
export type RoleCertification = Omit<RoleCertificationSeed, "slug"> & {
  slug: string;
  description: Locale3;
  passCriteria: Locale3;
  attempts: number;
  /** Exam price in TEC; null until the owner sets one (the exam then stays closed). */
  priceTec: number | null;
  /** Price of the ticket without finishing the modules and labs; null uses the standard mark-up. */
  soloPriceTec: number | null;
  /** Working days staff take to grade a report; null until the owner sets it. */
  resultDays: number | null;
  faq: { q: Locale3; a: Locale3 }[];
  art: ArtTheme;
  status: "DRAFT" | "OPEN";
};

const SEEDS: RoleCertificationSeed[] = [
  {
    slug: "tcna", acronym: "TCNA",
    title: { uz: "Tecsecure Certified Network Administrator", ru: "Tecsecure Certified Network Administrator", en: "Tecsecure Certified Network Administrator" },
    role: { uz: "Tarmoq administratori", ru: "Сетевой администратор", en: "Network administrator" },
    proves: [
      { uz: "Kichik ofis tarmog‘ini noldan loyihalash va sozlash", ru: "Спроектировать и настроить сеть небольшого офиса с нуля", en: "Design and configure a small office network from scratch" },
      { uz: "VLAN, NAT va marshrutlashni Cisco va MikroTik’da sozlash", ru: "Настроить VLAN, NAT и маршрутизацию на Cisco и MikroTik", en: "Set up VLANs, NAT and routing on Cisco and MikroTik" },
      { uz: "Firewall qoidalari va VPN’ni xavfsiz tartibda yozish", ru: "Написать правила firewall и VPN в безопасном порядке", en: "Write firewall rules and a VPN in a safe order" },
      { uz: "Qilingan ishni konfiguratsiya va hisobot bilan topshirish", ru: "Сдать работу с конфигурацией и отчётом", en: "Hand over the work with its configuration and a report" }
    ],
    exam: {
      days: 5,
      tasks: { uz: "Simulyatorda kichik ofis tarmog‘i: VLAN, NAT, firewall qoidalari va VPN", ru: "Сеть небольшого офиса в симуляторе: VLAN, NAT, правила firewall и VPN", en: "A small office network in a simulator: VLANs, NAT, firewall rules and a VPN" },
      deliverable: { uz: "Konfiguratsiya fayllari va yozma hisobot (PDF)", ru: "Файлы конфигурации и письменный отчёт (PDF)", en: "Configuration files and a written report (PDF)" }
    },
    requiredModules: ["network-fundamentals", "cisco-ios-fundamentals", "mikrotik-routeros-basics", "firewall-zero-to-hero", "kerio-control-zero-to-hero"],
    requiredLabs: ["subnet-vlsm-office", "cisco-ios-vlan-evidence-review", "mikrotik-config-review", "firewall-ruleset-review", "kerio-policy-order-review"],
    legacyExams: ["tec-network-foundations", "tec-cisco-ios-fundamentals", "tec-mikrotik-routeros", "tec-firewall-fundamentals", "tec-kerio-control"]
  },
  {
    slug: "tcsa", acronym: "TCSA",
    title: { uz: "Tecsecure Certified SOC Analyst", ru: "Tecsecure Certified SOC Analyst", en: "Tecsecure Certified SOC Analyst" },
    role: { uz: "SOC tahlilchi", ru: "Аналитик SOC", en: "SOC analyst" },
    proves: [
      { uz: "Linux va Windows loglaridan hujum izlarini topish", ru: "Находить следы атаки в журналах Linux и Windows", en: "Find attack traces in Linux and Windows logs" },
      { uz: "Insidentning vaqt chizig‘ini tiklash", ru: "Восстановить хронологию инцидента", en: "Rebuild an incident’s timeline" },
      { uz: "IOC’larni ajratib, xulosa va tavsiya yozish", ru: "Выделить IOC и написать вывод и рекомендации", en: "Extract IOCs and write findings and recommendations" }
    ],
    exam: {
      days: 5,
      tasks: { uz: "Loglar to‘plamida insidentni tekshirish: vaqt chizig‘i, IOC va xulosa", ru: "Расследование инцидента по набору журналов: хронология, IOC и вывод", en: "Investigate an incident in a set of logs: timeline, IOCs and findings" },
      deliverable: { uz: "Insident hisoboti (PDF)", ru: "Отчёт об инциденте (PDF)", en: "An incident report (PDF)" }
    },
    requiredModules: ["linux-fundamentals", "intro-cybersecurity", "soc-log-analysis", "windows-fundamentals"],
    requiredLabs: ["linux-permissions-audit", "ssh-bruteforce-auth-log", "windows-password-spray", "windows-baseline-review"],
    legacyExams: ["tec-linux-security-foundations", "tec-soc-foundations", "tec-windows-fundamentals"]
  },
  {
    slug: "tcpt", acronym: "TCPT",
    title: { uz: "Tecsecure Certified Penetration Tester", ru: "Tecsecure Certified Penetration Tester", en: "Tecsecure Certified Penetration Tester" },
    role: { uz: "Pentester (web va Active Directory)", ru: "Пентестер (веб и Active Directory)", en: "Penetration tester (web and Active Directory)" },
    proves: [
      { uz: "Web ilovadagi OWASP zaifliklarini topish va isbotlash", ru: "Находить и доказывать уязвимости OWASP в веб-приложении", en: "Find and prove OWASP weaknesses in a web application" },
      { uz: "Active Directory domenida imtiyozlarni oshirish yo‘llarini ko‘rsatish", ru: "Показать пути повышения привилегий в домене Active Directory", en: "Show privilege escalation paths in an Active Directory domain" },
      { uz: "Mijozga beriladigan professional pentest hisobotini yozish", ru: "Написать профессиональный отчёт о пентесте для заказчика", en: "Write a professional penetration test report for a client" }
    ],
    exam: {
      days: 7,
      tasks: { uz: "Lab muhitida web ilova va AD domen: bayroqlarni topish", ru: "Веб-приложение и домен AD в лаборатории: найти флаги", en: "A web application and an AD domain in the lab: capture the flags" },
      deliverable: { uz: "Professional pentest hisoboti (PDF)", ru: "Профессиональный отчёт о пентесте (PDF)", en: "A professional penetration test report (PDF)" }
    },
    requiredModules: ["web-security-owasp", "active-directory-security"],
    requiredLabs: ["web-sqli-access-log", "active-directory-privileged-access-review"],
    legacyExams: ["tec-web-security-owasp", "tec-active-directory-security"]
  },
  {
    slug: "tcsd", acronym: "TCSD",
    title: { uz: "Tecsecure Certified Surveillance Designer", ru: "Tecsecure Certified Surveillance Designer", en: "Tecsecure Certified Surveillance Designer" },
    role: { uz: "Videokuzatuv tizimlari loyihachisi", ru: "Проектировщик систем видеонаблюдения", en: "Video surveillance system designer" },
    proves: [
      { uz: "Obyekt rejasi bo‘yicha kamera joylashuvini tanlash", ru: "Расставить камеры по плану объекта", en: "Place cameras from a site plan" },
      { uz: "Disk hajmi va tarmoq yuklamasini hisoblash", ru: "Рассчитать объём дисков и нагрузку на сеть", en: "Size the storage and the network load" },
      { uz: "Maxfiylik talablarini hisobga olgan loyiha hujjatini tayyorlash", ru: "Подготовить проектный документ с учётом приватности", en: "Prepare a design document that respects privacy" }
    ],
    exam: {
      days: 5,
      tasks: { uz: "Berilgan obyekt rejasi bo‘yicha kamera joylashuvi, disk va tarmoq hisobi", ru: "По плану объекта: расстановка камер, расчёт дисков и сети", en: "From a site plan: camera placement, storage and network sizing" },
      deliverable: { uz: "Loyiha hujjati (PDF)", ru: "Проектный документ (PDF)", en: "A design document (PDF)" }
    },
    requiredModules: ["cctv-system-design"],
    requiredLabs: ["cctv-capacity-and-privacy-plan"],
    legacyExams: ["tec-cctv-system-design"]
  }
];

const DEFAULT_PASS: Locale3 = {
  uz: "Barcha majburiy bayroqlar topilgan va hisobot «o‘tdi» deb baholangan bo‘lishi kerak.",
  ru: "Найдены все обязательные флаги, и отчёт оценён как «сдано».",
  en: "Every required flag is found and the report is graded “passed”."
};
const OLD_START_ANSWER_UZ = "Ro‘yxatdagi barcha modul va laboratoriyalar tugagach.";
const START_ANSWER: Locale3 = {
  uz: "Ro‘yxatdagi modul va laboratoriyalar tugagach, oddiy narxda. O‘zingizga ishonsangiz, ularsiz ham boshlashingiz mumkin: buning bileti qimmatroq.",
  ru: "После всех модулей и лабораторий из списка, по обычной цене. Если вы уверены в своих знаниях, можно начать и без них: такой билет дороже.",
  en: "When every module and lab on the list is done, at the normal price. If you are sure of your skills you can also start without them: that ticket costs more."
};
const DEFAULT_FAQ: { q: Locale3; a: Locale3 }[] = [
  { q: { uz: "Avvalgi test sertifikatlarim nima bo‘ladi?", ru: "Что будет с моими прежними тестовыми сертификатами?", en: "What happens to my earlier test certificates?" },
    a: { uz: "Ular bekor qilinmaydi: «avvalgi dastur» belgisi bilan ro‘yxatda va tekshirish sahifasida ishlashda davom etadi.", ru: "Они не отменяются: остаются в списке и на странице проверки с пометкой «прежняя программа».", en: "They are not cancelled: they stay in the list and on the verification page, marked “previous programme”." } },
  { q: { uz: "Test savollari qoladimi?", ru: "Тестовые вопросы останутся?", en: "Do the test questions stay?" },
    a: { uz: "Ha, ular tayyorgarlik testi — ko‘nikma nishoni sifatida qoladi, lekin sertifikat bermaydi.", ru: "Да, как подготовительный тест — значок навыка, но сертификат они не дают.", en: "Yes, as a preparation test — a skill badge, but they give no certificate." } },
  { q: { uz: "Imtihonni qachon boshlasam bo‘ladi?", ru: "Когда можно начать экзамен?", en: "When can I start the exam?" },
    a: START_ANSWER }
];

/** The code's four certificates with every editable field filled; closed (DRAFT) until staff open them. */
export const ROLE_CERTIFICATIONS: RoleCertification[] = SEEDS.map(seed => ({
  ...seed,
  description: { uz: seed.proves.map(item => item.uz).join(". ") + ".", ru: seed.proves.map(item => item.ru).join(". ") + ".", en: seed.proves.map(item => item.en).join(". ") + "." },
  passCriteria: DEFAULT_PASS,
  attempts: 2,
  priceTec: null,
  soloPriceTec: null,
  resultDays: null,
  faq: DEFAULT_FAQ,
  art: ART_THEMES[seed.slug],
  status: "DRAFT"
}));

const text3 = z.object({ uz: z.string().trim().min(1).max(500), ru: z.string().trim().min(1).max(500), en: z.string().trim().min(1).max(500) });
const slugs = z.array(z.string().trim().min(1).max(120)).max(30);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** Everything staff may change on a certificate (the slug and the replaced older exams stay as coded). */
export const roleCertificationEditSchema = z.object({
  acronym: z.string().trim().regex(/^[A-Za-z]{2,6}$/).transform(value => value.toUpperCase()),
  title: text3, role: text3, description: text3, passCriteria: text3,
  proves: z.array(text3).min(1).max(8),
  exam: z.object({ days: z.number().int().min(1).max(30), tasks: text3, deliverable: text3 }),
  attempts: z.number().int().min(1).max(5),
  priceTec: z.number().int().min(0).max(1_000_000).nullable(),
  soloPriceTec: z.number().int().min(1).max(1_000_000).nullable().optional(),
  resultDays: z.number().int().min(1).max(60).nullable(),
  faq: z.array(z.object({ q: text3, a: text3 })).max(12),
  requiredModules: slugs, requiredLabs: slugs,
  art: z.object({ from: color, to: color, ink: color, glow: color, emblem: z.enum(["fortress", "tower", "lock", "lens", "plain"]) }),
  status: z.enum(["DRAFT", "OPEN"])
});
export type RoleCertificationEdit = z.infer<typeof roleCertificationEditSchema>;

/**
 * A stored edit laid over the code's certificate. A broken or partial row is ignored field by field
 * (the code value stays), so a bad save can never take a certificate page down.
 */
export function mergeRoleCertification(base: RoleCertification, data: unknown, status: string | null): RoleCertification {
  const parsed = roleCertificationEditSchema.partial().safeParse(data);
  const edit = parsed.success ? parsed.data : {};
  // Saved questions keep staff wording, except the old shipped answer that said modules are always required.
  const faq = (edit.faq ?? base.faq).map(item => item.a.uz === OLD_START_ANSWER_UZ ? { ...item, a: START_ANSWER } : item);
  return { ...base, ...edit, faq, soloPriceTec: edit.soloPriceTec ?? null, slug: base.slug, legacyExams: base.legacyExams, status: status === "OPEN" ? "OPEN" : "DRAFT" };
}

/** The dearer ticket for someone who has not finished the modules and labs; never at or below the normal price. */
export function roleSoloPrice(cert: Pick<RoleCertification, "priceTec" | "soloPriceTec">) {
  if (cert.priceTec === null) return null;
  return cert.soloPriceTec !== null && cert.soloPriceTec > cert.priceTec ? cert.soloPriceTec : soloTicketTec(cert.priceTec);
}
/** An exam may start only when the certificate is open and has a price set. */
export function roleExamOpen(cert: RoleCertification) {
  return cert.status === "OPEN" && cert.priceTec !== null;
}

export const getRoleCertification = (slug: string, certs: RoleCertification[] = ROLE_CERTIFICATIONS) => certs.find(item => item.slug === slug);

/** The role certificate an older exam now belongs to. */
export const roleForLegacyExam = (examSlug: string, certs: RoleCertification[] = ROLE_CERTIFICATIONS) => certs.find(item => item.legacyExams.includes(examSlug));

/** How far a learner is with a certificate's requirements. */
export function requirementProgress(cert: RoleCertification, modulesDone: ReadonlySet<string>, labsDone: ReadonlySet<string>) {
  const modules = cert.requiredModules.filter(slug => modulesDone.has(slug)).length;
  const labs = cert.requiredLabs.filter(slug => labsDone.has(slug)).length;
  const total = cert.requiredModules.length + cert.requiredLabs.length;
  return { modules, modulesTotal: cert.requiredModules.length, labs, labsTotal: cert.requiredLabs.length, ready: modules + labs === total, share: total ? (modules + labs) / total : 0 };
}

/** Certificates not yet earned, closest first (ties broken by the learner's skill in that area). */
export function recommendCertifications(earned: ReadonlySet<string>, modulesDone: ReadonlySet<string>, labsDone: ReadonlySet<string>, skill: Partial<Record<string, number>> = {}, certs: RoleCertification[] = ROLE_CERTIFICATIONS) {
  return certs
    .filter(cert => !earned.has(cert.slug))
    .map(cert => ({ cert, progress: requirementProgress(cert, modulesDone, labsDone) }))
    .sort((a, b) => b.progress.share - a.progress.share || (skill[b.cert.slug] ?? 0) - (skill[a.cert.slug] ?? 0));
}

/** The English name without the brand words, for the artwork's seal and caption. */
export function certificateArtName(cert: Pick<RoleCertification, "title">) {
  return cert.title.en.replace(/^Tecsecure\s+Certified\s+/i, "");
}
