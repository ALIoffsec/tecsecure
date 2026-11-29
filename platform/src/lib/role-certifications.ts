/**
 * The four role-based practical certificates (a proposal for the owner, see the report). Each one
 * merges several of the older test exams, asks for the role's modules and labs first, and is earned
 * with a multi-day hands-on exam plus a written report graded by staff. The older test exams stay as
 * preparation; certificates already issued from them keep working as "previous programme".
 * Pure data and helpers, tested alone.
 */
export type Locale3 = { uz: string; ru: string; en: string };
export type RoleCertSlug = "tcna" | "tcsa" | "tcpt" | "tcsd";

export type RoleCertification = {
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

export const ROLE_CERTIFICATIONS: RoleCertification[] = [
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

/** Proposed rules shared by all four (the owner confirms them; see the report). */
export const ROLE_EXAM_RULES = { attemptsPerVoucher: 2 } as const;

/** The practical exams open only after the owner approves the list and the exam tables exist. */
export const ROLE_EXAMS_OPEN = false;

export const getRoleCertification = (slug: string) => ROLE_CERTIFICATIONS.find(item => item.slug === slug);

/** The role certificate an older exam now belongs to. */
export const roleForLegacyExam = (examSlug: string) => ROLE_CERTIFICATIONS.find(item => item.legacyExams.includes(examSlug));

/** How far a learner is with a certificate's requirements. */
export function requirementProgress(cert: RoleCertification, modulesDone: ReadonlySet<string>, labsDone: ReadonlySet<string>) {
  const modules = cert.requiredModules.filter(slug => modulesDone.has(slug)).length;
  const labs = cert.requiredLabs.filter(slug => labsDone.has(slug)).length;
  const total = cert.requiredModules.length + cert.requiredLabs.length;
  return { modules, modulesTotal: cert.requiredModules.length, labs, labsTotal: cert.requiredLabs.length, ready: modules + labs === total, share: total ? (modules + labs) / total : 0 };
}

/** Certificates not yet earned, closest first (ties broken by the learner's skill in that area). */
export function recommendCertifications(earned: ReadonlySet<string>, modulesDone: ReadonlySet<string>, labsDone: ReadonlySet<string>, skill: Partial<Record<RoleCertSlug, number>> = {}) {
  return ROLE_CERTIFICATIONS
    .filter(cert => !earned.has(cert.slug))
    .map(cert => ({ cert, progress: requirementProgress(cert, modulesDone, labsDone) }))
    .sort((a, b) => b.progress.share - a.progress.share || (skill[b.cert.slug] ?? 0) - (skill[a.cert.slug] ?? 0));
}
