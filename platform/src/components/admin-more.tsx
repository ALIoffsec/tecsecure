"use client";

import Link from "next/link";
import { useSitePreferences } from "@/components/site-preferences";
import { UiIcon } from "@/components/ui-icon";
import { SignOutRow } from "@/components/cabinet/sign-out-row";
import { adminNavGroups, visibleNav } from "@/lib/admin-nav";

const words = {
  uz: { title: "Yana", desktop: "Kompyuterda ochish", desktopLine: "To‘liq admin panelni brauzerda ochish" },
  ru: { title: "Ещё", desktop: "Открыть на компьютере", desktopLine: "Открыть полную админку в браузере" },
  en: { title: "More", desktop: "Open on a computer", desktopLine: "Open the full admin panel in a browser" }
} as const;

/**
 * The staff Mini App's "More" tab: every section this person may open, in the same groups as the admin menu
 * (lib/admin-nav.ts), as grouped rows, then the full panel in a browser and sign out. Also a plain page on the site.
 */
export function AdminMore({ role, permissions }: { role: string; permissions: string[] }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const groups = visibleNav({ role, permissions });
  const openDesktop = () => {
    const url = new URL("/admin", window.location.origin).toString();
    const telegram = (window as unknown as { Telegram?: { WebApp?: { openLink?: (url: string) => void } } }).Telegram?.WebApp;
    if (telegram?.openLink) telegram.openLink(url); else window.open(url, "_blank", "noopener");
  };
  return <div className="admin-more">
    <h1 className="admin-page-title">{w.title}</h1>
    {groups.map(({ group, items }) => <section className="admin-more-group" key={group}>
      {adminNavGroups[group][locale] && <h2>{adminNavGroups[group][locale]}</h2>}
      <ul className="cab-group">{items.map(item => <li key={item.key}><Link className="cab-group-row" href={item.href} prefetch={false}>
        <span className={`cab-tone tone-${item.tone}`} aria-hidden="true"><UiIcon name={item.icon} size={16} /></span>
        <span className="cab-group-label">{item.label[locale]}</span>
        <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
      </Link></li>)}</ul>
    </section>)}
    <ul className="cab-group">
      <li><button type="button" className="cab-group-row" onClick={openDesktop}>
        <span className="cab-tone tone-grey" aria-hidden="true"><UiIcon name="monitor" size={16} /></span>
        <span className="cab-setting-text"><strong>{w.desktop}</strong><small>{w.desktopLine}</small></span>
      </button></li>
    </ul>
    <ul className="cab-group"><li><SignOutRow redirectTo="/login" /></li></ul>
  </div>;
}
