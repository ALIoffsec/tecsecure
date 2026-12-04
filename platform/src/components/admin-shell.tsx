"use client";

import Link from "next/link";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useSitePreferences } from "@/components/site-preferences";
import { UiIcon } from "@/components/ui-icon";
import { SignOutRow } from "@/components/cabinet/sign-out-row";
import { activeNavItem, adminNavGroups, visibleNav, type AdminNavBadge } from "@/lib/admin-nav";

const words = {
  uz: { menu: "Bo‘limlar", close: "Yopish", sections: "Admin bo‘limlari", signOut: "Hisobdan chiqish" },
  ru: { menu: "Разделы", close: "Закрыть", sections: "Разделы админки", signOut: "Выйти из аккаунта" },
  en: { menu: "Sections", close: "Close", sections: "Admin sections", signOut: "Sign out" }
} as const;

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

  return <div className="admin-area admin-shell" data-menu-open={open || undefined}>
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
      <div className="admin-nav-footer"><SignOutRow redirectTo="/staff/login" className="admin-nav-sign-out" /></div>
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
  </div>;
}
