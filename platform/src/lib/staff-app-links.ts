/**
 * The staff Mini App is the admin panel itself, opened inside Telegram (spec 2026-12-06: "the phone version
 * of the admin panel"). Bot buttons carry a short start parameter; this turns it into an admin page and back.
 * Pure, tested alone (staff-app-links.test.ts). Telegram allows [A-Za-z0-9_-], up to 64 characters.
 */
export type StaffTarget =
  | { kind: "today" } | { kind: "inbox"; id?: string } | { kind: "requests" } | { kind: "orders" } | { kind: "payments" }
  | { kind: "wallet" } | { kind: "quotes" } | { kind: "exams" } | { kind: "shops" } | { kind: "customer"; id: string } | { kind: "request"; id: string } | { kind: "monitoring" };

const ID = /^[a-z0-9]{8,40}$/i;

/** The start parameter for a bot button ("c_<id>" for a conversation, "rq" for requests, ...). */
export function staffStartParam(target: StaffTarget): string {
  switch (target.kind) {
    case "inbox": return target.id && ID.test(target.id) ? `c_${target.id}` : "inbox";
    case "customer": return ID.test(target.id) ? `u_${target.id}` : "today";
    case "request": return ID.test(target.id) ? `r_${target.id}` : "rq";
    case "requests": return "rq";
    case "orders": return "or";
    case "payments": return "pay";
    case "wallet": return "wal";
    case "quotes": return "quo";
    case "exams": return "exam";
    case "shops": return "shop";
    case "monitoring": return "mon";
    default: return "today";
  }
}

/** The admin page a start parameter (or ?open=) leads to; anything unknown opens "Today". Never an outside address. */
export function staffAppPath(param: unknown): string {
  const value = typeof param === "string" ? param.trim() : "";
  const conversation = /^c_([a-z0-9]{8,40})$/i.exec(value);
  if (conversation) return `/admin/inbox/${conversation[1]}`;
  const customer = /^u_([a-z0-9]{8,40})$/i.exec(value);
  if (customer) return `/admin/crm/customers/${customer[1]}`;
  const request = /^r_([a-z0-9]{8,40})$/i.exec(value);
  if (request) return `/admin/crm/requests/${request[1]}`;
  const fixed: Record<string, string> = {
    inbox: "/admin/inbox", rq: "/admin/crm/requests", or: "/admin/orders", pay: "/admin?section=payments", wal: "/admin?section=wallet",
    quo: "/admin?section=projects", exam: "/admin/role-exams", shop: "/admin/shops", mon: "/admin/monitoring", today: "/admin/crm"
  };
  return fixed[value] ?? "/admin/crm";
}

/** The start parameter for a notification about one reference: requests TS-/REQ-, orders ORD-, messages MSG-. */
export function startParamForReference(reference: string): string {
  if (/^ORD-/i.test(reference)) return "or";
  if (/^MSG-/i.test(reference)) return "inbox";
  if (/^(TS|REQ)-/i.test(reference)) return "rq";
  return "today";
}

/**
 * The "Open in the Mini App" button for a staff notification. In a private chat Telegram allows a web_app
 * button straight into /tg/staff; in a group only a link, which opens the staff bot's Mini App through
 * `?startapp=` (the bot needs a Main Mini App set in BotFather). Null when neither can be built.
 */
export function miniAppButton(param: string, chatId: string, appUrl: string | undefined, staffBotUsername: string): { text: string; web_app?: { url: string }; url?: string } | null {
  const text = "📱 Mini App’da ochish";
  const safe = /^[A-Za-z0-9_-]{1,64}$/.test(param) ? param : "today";
  if (!chatId.startsWith("-") && appUrl) {
    try { return { text, web_app: { url: new URL(`/tg/staff?open=${safe}`, appUrl).toString() } }; } catch { /* fall through to the link */ }
  }
  const bot = staffBotUsername.replace(/^@/, "");
  return /^[A-Za-z0-9_]{5,32}$/.test(bot) ? { text, url: `https://t.me/${bot}?startapp=${safe}` } : null;
}
