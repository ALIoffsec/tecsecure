"use client";

import Link from "next/link";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useSitePreferences } from "@/components/site-preferences";
import { UiIcon } from "@/components/ui-icon";
import { SignOutRow } from "@/components/cabinet/sign-out-row";
import { activeNavItem, adminNav, adminNavGroups, canSeeNavItem, visibleNav, type AdminNavBadge } from "@/lib/admin-nav";
import { SESSION_KEY } from "@/components/telegram-bridge";

const words = {
  uz: { menu: "Bo‘limlar", close: "Yopish", sections: "Admin bo‘limlari", signOut: "Hisobdan chiqish", tabs: { today: "Bugun", inbox: "Xabarlar", requests: "Arizalar", orders: "Buyurtmalar", more: "Yana" } },
  ru: { menu: "Разделы", close: "Закрыть", sections: "Разделы админки", signOut: "Выйти из аккаунта", tabs: { today: "Сегодня", inbox: "Сообщения", requests: "Заявки", orders: "Заказы", more: "Ещё" } },
  en: { menu: "Sections", close: "Close", sections: "Admin sections", signOut: "Sign out", tabs: { today: "Today", inbox: "Messages", requests: "Requests", orders: "Orders", more: "More" } }
} as const;

/** The staff Mini App's bottom tabs: four admin pages and "More" (the full grouped menu as a sheet). */
const telegramTabs = [
  { key: "crm", tab: "today", icon: "home" }, { key: "inbox", tab: "inbox", icon: "mail" },
  { key: "requests", tab: "requests", icon: "clipboard" }, { key: "orders", tab: "orders", icon: "truck" }
] as const;

type ShellProps = { role: string; permissions: string[]; badges: Partial<Record<AdminNavBadge, number>>; children: ReactNode };

/**
 * One frame for every /admin page: the grouped side menu with the current item marked, the page's title
 * (the item's name) and sign out at the bottom. On a phone the menu is closed and opens as a sheet, so the
 * content is visible at once. The staff Mini App (/admin/app) draws its own frame and is left alone.
 */
export function AdminShell(props: ShellProps) {
  const pathname = usePathname();
  if (pathname === "/admin/app" || pathname.startsWith("/admin/app/")) return <div className="admin-area">{props.children}</div>;
  return <Suspense fallback={<AdminFrame {...props} pathname={pathname} section={null} />}><AdminFrameWithSection {...props} pathname={pathname} /></Suspense>;
}

function AdminFrameWithSection(props: ShellProps & { pathname: string }) {
  const section = useSearchParams().get("section");
  return <AdminFrame {...props} section={section} />;
}

function AdminFrame({ role, permissions, badges, children, pathname, section }: ShellProps & { pathname: string; section: string | null }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [open, setOpen] = useState(false);
  // Inside the staff Mini App (opened from /tg/staff) the admin panel gets Telegram's bottom tabs.
  const [telegram, setTelegram] = useState(false);
  useEffect(() => { try { setTelegram(sessionStorage.getItem(SESSION_KEY) === "staff"); } catch { setTelegram(false); } }, []);
  // While the on-screen keyboard is up (a field has focus) the bottom tabs step aside.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!telegram) return;
    const isField = (target: EventTarget | null) => target instanceof HTMLElement && target.matches("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select");
    const onIn = (event: FocusEvent) => { if (isField(event.target)) setTyping(true); };
    const onOut = (event: FocusEvent) => { if (isField(event.target)) setTyping(false); };
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => { document.removeEventListener("focusin", onIn); document.removeEventListener("focusout", onOut); };
  }, [telegram]);
  const groups = visibleNav({ role, permissions });
  const active = activeNavItem(pathname, section);
  const title = active?.exact ? active.item.label[locale] : null;

  // A choice in the sheet closes it; Escape closes it too.
  useEffect(() => { setOpen(false); }, [pathname, section]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const tabs = telegramTabs.flatMap(tab => {
    const item = adminNav.find(entry => entry.key === tab.key);
    return item && canSeeNavItem({ role, permissions }, item) ? [{ ...tab, item }] : [];
  });
  const tap = () => { try { (window as unknown as { Telegram?: { WebApp?: { HapticFeedback?: { selectionChanged: () => void } } } }).Telegram?.WebApp?.HapticFeedback?.selectionChanged(); } catch { /* outside Telegram */ } };

  return <div className="admin-area admin-shell" data-menu-open={open || undefined} data-telegram={telegram || undefined}>
    <aside className="admin-nav" id="admin-nav" aria-label={w.sections}>
      <div className="admin-nav-sheet-head">
        <strong>{w.menu}</strong>
        <button type="button" className="admin-nav-close" onClick={() => setOpen(false)} aria-label={w.close}>{w.close}</button>
      </div>
      <nav className="admin-nav-groups">
        {groups.map(({ group, items }) => <div className="admin-nav-group" key={group}>
          {adminNavGroups[group][locale] && <span className="admin-nav-group-title">{adminNavGroups[group][locale]}</span>}
          {items.map(item => {
            const current = active?.item.key === item.key;
            const count = item.badge ? badges[item.badge] ?? 0 : 0;
            return <Link key={item.key} href={item.href} className="admin-nav-item" aria-current={current ? "page" : undefined} prefetch={false}>
              <span className={`admin-nav-icon tone-${item.tone}`} aria-hidden="true"><UiIcon name={item.icon} size={16} /></span>
              <span className="admin-nav-label">{item.label[locale]}</span>
              {count > 0 && <span className="admin-nav-count">{count > 999 ? "999+" : count}</span>}
            </Link>;
          })}
        </div>)}
      </nav>
      <div className="admin-nav-footer"><SignOutRow redirectTo="/login" className="admin-nav-sign-out" /></div>
    </aside>
    <button type="button" className="admin-nav-backdrop" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />
    <div className="admin-main">
      <div className="admin-topbar">
        <button type="button" className="admin-menu-button" aria-controls="admin-nav" aria-expanded={open} onClick={() => setOpen(true)}>
          <span aria-hidden="true" className="admin-menu-glyph" />{w.menu}
        </button>
        {title && <h1 className="admin-page-title">{title}</h1>}
      </div>
      {children}
    </div>
    {telegram && <nav className="admin-tabbar" aria-label={w.sections} data-typing={typing || undefined}>
      {tabs.map(tab => <Link key={tab.key} href={tab.item.href} prefetch={false} onClick={tap} aria-current={active?.item.key === tab.key ? "page" : undefined}>
        <UiIcon name={tab.icon} size={22} /><span>{w.tabs[tab.tab]}</span>
        {tab.item.badge && (badges[tab.item.badge] ?? 0) > 0 && <b className="admin-tabbar-count">{badges[tab.item.badge]}</b>}
      </Link>)}
      <Link href="/admin/more" prefetch={false} onClick={tap} aria-current={pathname === "/admin/more" ? "page" : undefined}><UiIcon name="layout" size={22} /><span>{w.tabs.more}</span></Link>
    </nav>}
  </div>;
}
