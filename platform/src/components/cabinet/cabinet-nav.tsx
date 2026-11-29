"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSitePreferences } from "@/components/site-preferences";
import { UiIcon, type IconName } from "@/components/ui-icon";
import { CABINET_GROUPS, cabinetLabels, cabinetSectionOf, cabinetSections, type CabinetSection } from "@/lib/cabinet-routes";
import { SignOutRow } from "./sign-out-row";

export type CabinetNavState = { show: Partial<Record<CabinetSection, boolean>>; counts: Partial<Record<CabinetSection, number>> };

const bellWords = { uz: "Bildirishnomalar", ru: "Уведомления", en: "Notifications" } as const;

/** Each section's coloured square, as on the phone's settings list. */
const tones: Record<CabinetSection, { icon: IconName; tone: string }> = {
  home: { icon: "user", tone: "blue" },
  settings: { icon: "settings", tone: "grey" },
  orders: { icon: "truck", tone: "orange" },
  requests: { icon: "clipboard", tone: "teal" },
  wallet: { icon: "wallet", tone: "green" },
  devices: { icon: "server", tone: "grey" },
  messages: { icon: "mail", tone: "blue" },
  learning: { icon: "book", tone: "violet" },
  certificates: { icon: "shield", tone: "gold" }
};

function Row({ href, label, icon, tone, count, current }: { href: string; label: string; icon: IconName; tone: string; count: number; current: boolean }) {
  return <li><Link className="cab-group-row" href={href} aria-current={current ? "page" : undefined}>
    <span className={`cab-tone tone-${tone}`} aria-hidden="true"><UiIcon name={icon} size={16} /></span>
    <span className="cab-group-label">{label}</span>
    {count > 0 && <span className="cab-nav-count">{count > 9 ? "9+" : count}</span>}
    <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
  </Link></li>;
}

/**
 * The profile's own menu, as iOS grouped lists: Account, Purchases and Learning, then sign out as a
 * plain red row. The side menu on a computer; on a phone the same list closes the profile's home page.
 */
export function CabinetNav({ state, unread = 0 }: { state: CabinetNavState; unread?: number }) {
  const pathname = usePathname();
  const { locale } = useSitePreferences();
  const labels = cabinetLabels[locale];
  const current = cabinetSectionOf(pathname);
  const items = cabinetSections.filter(item => !item.optional || state.show[item.id] || current === item.id);
  return <nav className="cab-nav" aria-label={labels.nav}>
    {CABINET_GROUPS.map(group => <div className="cab-nav-group" key={group}>
      <h2 className="cab-nav-heading">{labels.groups[group]}</h2>
      <ul className="cab-group">
        {items.filter(item => item.group === group).map(item => <Row key={item.id} href={item.href} label={item.id === "home" ? labels.profile : labels[item.id]}
          icon={tones[item.id].icon} tone={tones[item.id].tone} count={state.counts[item.id] ?? 0} current={current === item.id} />)}
        {group === "account" && <Row href="/portal/notifications" label={bellWords[locale]} icon="bell" tone="red" count={unread} current={pathname.startsWith("/portal/notifications")} />}
      </ul>
    </div>)}
    <ul className="cab-group cab-group-out"><li><SignOutRow /></li></ul>
  </nav>;
}
