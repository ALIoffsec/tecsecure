/**
 * The admin desk's side menu: every item, the group it sits in, the URL it opens and who may see it.
 * One list for every /admin page, so the menu, the marked item and the page title agree everywhere.
 * At most two levels: a group, then its items. Pure, tested alone (admin-nav.test.ts).
 */
import type { AdminModule } from "./auth";

export type AdminNavGroup = "home" | "crm" | "shop" | "content" | "learning" | "system";
export type AdminNavBadge = "inbox" | "requests" | "payments" | "wallet" | "orders" | "shops";
type Locale = "uz" | "ru" | "en";
type Words = Record<Locale, string>;

export type AdminNavItem = {
  key: string;
  group: AdminNavGroup;
  /** A route ("/admin/orders") or a section of the admin home ("/admin?section=news"). */
  href: string;
  icon: "home" | "users" | "mail" | "clipboard" | "network" | "receipt" | "creditCard" | "wallet" | "truck" | "box" | "building" | "toolbox" | "newspaper" | "layout" | "briefcase" | "book" | "check" | "shield" | "monitor" | "server" | "settings";
  tone: "blue" | "violet" | "teal" | "green" | "orange" | "gold" | "red" | "grey";
  label: Words;
  /** Who sees it: "staff" is every staff member; a module needs that module (founders and admins see all); "privileged" is founders and admins only. */
  access: "staff" | "privileged" | AdminModule;
  badge?: AdminNavBadge;
};

export const adminNavGroups: Record<AdminNavGroup, Words> = {
  home: { uz: "", ru: "", en: "" },
  crm: { uz: "CRM", ru: "CRM", en: "CRM" },
  shop: { uz: "Do‘kon", ru: "Магазин", en: "Store" },
  content: { uz: "Kontent", ru: "Контент", en: "Content" },
  learning: { uz: "Ta’lim", ru: "Обучение", en: "Learning" },
  system: { uz: "Tizim", ru: "Система", en: "System" }
};

export const adminNav: AdminNavItem[] = [
  { key: "overview", group: "home", href: "/admin", icon: "home", tone: "blue", access: "staff", label: { uz: "Umumiy holat", ru: "Обзор", en: "Overview" } },
  { key: "account", group: "home", href: "/admin/account", icon: "shield", tone: "grey", access: "staff", label: { uz: "Hisobim", ru: "Мой аккаунт", en: "My account" } },

  { key: "crm", group: "crm", href: "/admin/crm", icon: "users", tone: "violet", access: "staff", label: { uz: "Ish kunim", ru: "Мой день", en: "My day" } },
  { key: "inbox", group: "crm", href: "/admin/inbox", icon: "mail", tone: "teal", access: "staff", badge: "inbox", label: { uz: "Xabarlar", ru: "Сообщения", en: "Messages" } },
  { key: "requests", group: "crm", href: "/admin/crm/requests", icon: "clipboard", tone: "teal", access: "REQUESTS", badge: "requests", label: { uz: "Arizalar", ru: "Заявки", en: "Requests" } },
  { key: "projects", group: "crm", href: "/admin?section=projects", icon: "network", tone: "violet", access: "PROJECTS", label: { uz: "Takliflar", ru: "Предложения", en: "Quotes" } },
  { key: "invoices", group: "crm", href: "/admin?section=invoices", icon: "receipt", tone: "green", access: "PAYMENTS", label: { uz: "Hisob-fakturalar", ru: "Счета", en: "Invoices" } },
  { key: "payments", group: "crm", href: "/admin?section=payments", icon: "creditCard", tone: "green", access: "PAYMENTS", badge: "payments", label: { uz: "Qo‘lda to‘lovlar", ru: "Ручные оплаты", en: "Manual payments" } },
  { key: "wallet", group: "crm", href: "/admin?section=wallet", icon: "wallet", tone: "gold", access: "WALLET", badge: "wallet", label: { uz: "Hamyon", ru: "Кошелёк", en: "Wallet" } },

  { key: "orders", group: "shop", href: "/admin/orders", icon: "truck", tone: "orange", access: "PRODUCTS", badge: "orders", label: { uz: "Buyurtmalar", ru: "Заказы", en: "Orders" } },
  { key: "products", group: "shop", href: "/admin?section=products", icon: "box", tone: "orange", access: "PRODUCTS", label: { uz: "Mahsulotlar", ru: "Товары", en: "Products" } },
  { key: "shops", group: "shop", href: "/admin/shops", icon: "building", tone: "gold", access: "privileged", badge: "shops", label: { uz: "Sotuvchilar", ru: "Продавцы", en: "Sellers" } },

  { key: "services", group: "content", href: "/admin?section=services", icon: "toolbox", tone: "blue", access: "SERVICES", label: { uz: "Xizmatlar", ru: "Услуги", en: "Services" } },
  { key: "news", group: "content", href: "/admin?section=news", icon: "newspaper", tone: "red", access: "NEWS", label: { uz: "Yangiliklar", ru: "Новости", en: "News" } },
  { key: "content", group: "content", href: "/admin?section=content", icon: "layout", tone: "violet", access: "CONTENT", label: { uz: "Sayt bloklari", ru: "Блоки сайта", en: "Site blocks" } },
  { key: "ai", group: "content", href: "/admin/ai", icon: "toolbox", tone: "violet", access: "privileged", label: { uz: "AI yordamchilar", ru: "AI-помощники", en: "AI helpers" } },
  { key: "portfolio", group: "content", href: "/admin?section=portfolio", icon: "briefcase", tone: "orange", access: "PORTFOLIO", label: { uz: "Portfolio", ru: "Портфолио", en: "Portfolio" } },

  { key: "learning", group: "learning", href: "/admin?section=learning", icon: "book", tone: "violet", access: "CONTENT", label: { uz: "Darslar", ru: "Уроки", en: "Lessons" } },
  { key: "certifications", group: "learning", href: "/admin/certifications", icon: "shield", tone: "blue", access: "CONTENT", label: { uz: "Sertifikatlar", ru: "Сертификаты", en: "Certificates" } },
  { key: "role-exams", group: "learning", href: "/admin/role-exams", icon: "check", tone: "green", access: "CONTENT", label: { uz: "Imtihon hisobotlari", ru: "Отчёты экзаменов", en: "Exam reports" } },

  { key: "company", group: "system", href: "/admin?section=company", icon: "building", tone: "grey", access: "COMPANY", label: { uz: "Kompaniya", ru: "Компания", en: "Company" } },
  { key: "subscriptions", group: "system", href: "/admin?section=subscriptions", icon: "monitor", tone: "green", access: "SUBSCRIPTIONS", label: { uz: "Tariflar", ru: "Тарифы", en: "Plans" } },
  { key: "monitoring", group: "system", href: "/admin/monitoring", icon: "server", tone: "green", access: "SUBSCRIPTIONS", label: { uz: "Monitoring", ru: "Мониторинг", en: "Monitoring" } },
  { key: "users", group: "system", href: "/admin?section=users", icon: "users", tone: "blue", access: "privileged", label: { uz: "Xodimlar", ru: "Сотрудники", en: "Staff" } },
  { key: "system", group: "system", href: "/admin?section=system", icon: "settings", tone: "grey", access: "SYSTEM", label: { uz: "Integratsiyalar", ru: "Интеграции", en: "Integrations" } }
];

type Actor = { role: string; permissions: readonly string[] };

export function canSeeNavItem(actor: Actor, item: AdminNavItem): boolean {
  const privileged = actor.role === "FOUNDER" || actor.role === "ADMIN";
  if (!privileged && actor.role !== "STAFF") return false;
  if (item.access === "staff") return true;
  if (item.access === "privileged") return privileged;
  return privileged || actor.permissions.includes(item.access);
}

/** The menu this person sees, in groups, empty groups left out. */
export function visibleNav(actor: Actor): { group: AdminNavGroup; items: AdminNavItem[] }[] {
  const groups = Object.keys(adminNavGroups) as AdminNavGroup[];
  return groups
    .map(group => ({ group, items: adminNav.filter(item => item.group === group && canSeeNavItem(actor, item)) }))
    .filter(entry => entry.items.length > 0);
}

/** The admin home's sections, each with its menu item (the section param is only accepted from this list). */
export const adminSectionKeys = adminNav.filter(item => item.href.startsWith("/admin?section=")).map(item => item.key);

/**
 * The item a page belongs to: an exact route, a section of the admin home, or the parent of a detail page
 * (a customer card belongs to "Mijozlar", a conversation to "Xabarlar"). `exact` says the page is the item's
 * own list, so the shell may show the item's name as the page title; detail pages keep their own title.
 */
export function activeNavItem(pathname: string, section: string | null): { item: AdminNavItem; exact: boolean } | null {
  if (pathname === "/admin") {
    const wanted = section && adminSectionKeys.includes(section) ? adminNav.find(item => item.key === section) : undefined;
    return { item: wanted ?? adminNav[0], exact: true };
  }
  const routes = adminNav.filter(item => !item.href.includes("?") && item.href !== "/admin");
  const own = routes.find(item => item.href === pathname);
  if (own) return { item: own, exact: true };
  // The closest parent wins: a request's page belongs to the requests, not to the CRM home above them.
  const parent = routes.filter(item => pathname.startsWith(`${item.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  if (parent) return { item: parent, exact: false };
  // A product's edit page belongs to the products list.
  if (pathname.startsWith("/admin/products/")) return { item: adminNav.find(item => item.key === "products")!, exact: false };
  return null;
}
