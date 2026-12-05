"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { UiIcon, type IconName } from "./ui-icon";
import { CartIcon, useCart } from "./cart";
import { serviceCartWords, useServiceCart } from "./service-cart";
import { HelpHeaderButton } from "./help-panel";
import { siteCopy } from "@/lib/site-copy";
import type { Locale } from "@/lib/messages";
import { AppInstallButton } from "./app-install-button";
import { SearchPalette } from "./search-field";
import { motionOff, setMotionOff } from "@/lib/motion";

const languages: { id: Locale; label: string }[] = [{ id: "uz", label: "O‘zbekcha" }, { id: "ru", label: "Русский" }, { id: "en", label: "English" }];

function isActive(pathname: string, prefixes: string[]) {
  return prefixes.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Hides on the way down and returns on the first move up, without reacting to tiny scroll jitter. */
function useHideOnScroll(locked: boolean) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - last;
      if (Math.abs(delta) < 6) return;
      setHidden(delta > 0 && y > 96);
      last = y;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);
  return hidden && !locked;
}

/** Stays in reach while someone browses the shop, on the right, just above the bottom bar on phones. */
function ShopCartButton({ typing }: { typing: boolean }) {
  const { locale } = useSitePreferences();
  const c = siteCopy[locale];
  const count = useCart().reduce((sum, line) => sum + line.quantity, 0);
  return <Link className="shop-cart-fab" href="/cart" data-typing={typing} data-filled={count > 0} aria-label={`${c.nav.cart}${count ? `: ${count}` : ""}`} title={c.nav.cart}>
    <CartIcon />
    <span className="shop-cart-fab-label">{c.nav.cart}</span>
    {count > 0 && <span className="shop-cart-fab-count" key={count}>{count}</span>}
  </Link>;
}

/** The same floating button on the services pages, for the separate services cart. */
function ServiceCartButton({ typing }: { typing: boolean }) {
  const { locale } = useSitePreferences();
  const label = serviceCartWords[locale].goToCart;
  const count = useServiceCart().reduce((sum, line) => sum + line.quantity, 0);
  return <Link className="shop-cart-fab" href="/services/cart" data-typing={typing} data-filled={count > 0} aria-label={`${label}${count ? `: ${count}` : ""}`} title={label}>
    <CartIcon />
    <span className="shop-cart-fab-label">{label}</span>
    {count > 0 && <span className="shop-cart-fab-count" key={count}>{count}</span>}
  </Link>;
}

const menuWords = {
  uz: { join: "Jamoaga qo‘shilish", joinLine: "Ochiq ish o‘rinlari va amaliyot", about: "Biz haqimizda", work: "Bajarilgan ishlar", news: "Yangiliklar", contact: "Aloqa", help: "Yordam", faq: "Ko‘p so‘raladigan savollar", delivery: "Yetkazish va to‘lov", estimate: "Smeta kalkulyatori" },
  ru: { join: "Присоединиться к команде", joinLine: "Открытые вакансии и стажировки", about: "О нас", work: "Наши работы", news: "Новости", contact: "Контакты", help: "Помощь", faq: "Частые вопросы", delivery: "Доставка и оплата", estimate: "Калькулятор сметы" },
  en: { join: "Join the team", joinLine: "Open positions and internships", about: "About us", work: "Our work", news: "News", contact: "Contact", help: "Help", faq: "Frequently asked questions", delivery: "Delivery and payment", estimate: "Estimate calculator" }
} as const;

export function SiteNav() {
  const { locale, setLocale, theme, setTheme, t, openCookieSettings } = useSitePreferences();
  const c = siteCopy[locale];
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mega, setMega] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [searching, setSearching] = useState(false);
  const [motion, setMotion] = useState(true);
  useEffect(() => { setMotion(!motionOff()); }, [open]);
  const toggle = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef(0);
  const hidden = useHideOnScroll(open || mega !== null || searching);

  useEffect(() => { setOpen(false); setMega(null); setSearching(false); }, [pathname]);

  // The dock would ride on top of the on-screen keyboard, so it steps aside while someone types.
  useEffect(() => {
    const isField = (target: EventTarget | null) => target instanceof HTMLElement && target.matches("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select");
    const onIn = (event: FocusEvent) => { if (isField(event.target)) setTyping(true); };
    const onOut = (event: FocusEvent) => { if (isField(event.target)) setTyping(false); };
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => { document.removeEventListener("focusin", onIn); document.removeEventListener("focusout", onOut); };
  }, []);

  useEffect(() => {
    if (!open) return;
    document.documentElement.dataset.sheetOpen = "";
    return () => { delete document.documentElement.dataset.sheetOpen; };
  }, [open]);

  const primary = [
    { key: "services", group: c.menu.services, active: ["/services", "/contact", "/request-service", "/request-quote", "/consultation", "/cybersecurity", "/monitoring"] },
    { key: "learning", group: c.menu.learning, active: ["/learning", "/store"] },
    { key: "shop", group: c.menu.shop, active: ["/products", "/cart"] }
  ];
  const dock: { href: string; title: string; icon: IconName; active: string[]; badge?: number }[] = [
    { href: "/", title: c.nav.home, icon: "home", active: [] },
    { href: "/services", title: c.menu.services.title, icon: "toolbox", active: primary[0].active },
    { href: "/learning", title: c.menu.learning.title, icon: "book", active: primary[1].active },
    { href: "/products", title: c.menu.shop.title, icon: "box", active: primary[2].active },
    { href: "/portal", title: c.nav.account, icon: "user", active: ["/portal", "/login", "/register", "/admin", "/staff"] }
  ];
  const dockIndex = dock.findIndex(item => item.href === "/" ? pathname === "/" : isActive(pathname, item.active));
  const openMega = (key: string) => { window.clearTimeout(closeTimer.current); setMega(key); };
  const closeMega = () => { closeTimer.current = window.setTimeout(() => setMega(null), 140); };
  // The menu is short on purpose: the four main sections, then Company and Help, at most four rows each.
  // Legal links stay in the footer.
  const m = menuWords[locale];
  const menuGroups: { key: string; title: string; links: { href: string; title: string; icon?: IconName; tone?: string }[] }[] = [
    { key: "main", title: "", links: [
      { href: "/services", title: c.menu.services.title, icon: "toolbox", tone: "blue" },
      { href: "/learning", title: c.menu.learning.title, icon: "book", tone: "violet" },
      { href: "/products", title: c.menu.shop.title, icon: "box", tone: "orange" },
      { href: "/portal", title: c.nav.account, icon: "user", tone: "green" }
    ] },
    { key: "company", title: c.menu.company.title, links: [
      { href: "/about", title: m.about }, { href: "/work", title: m.work }, { href: "/news", title: m.news }, { href: "/contact", title: m.contact }
    ] },
    { key: "help", title: m.help, links: [
      { href: "/services#faq", title: m.faq }, { href: "/terms", title: m.delivery }, { href: "/estimate", title: m.estimate }
    ] }
  ];

  return <>
    <header className="portal-nav" data-hidden={hidden} onKeyDown={event => {
      if (event.key !== "Escape") return;
      if (open) { setOpen(false); toggle.current?.focus(); }
      setMega(null);
    }}>
      <a className="skip-link" href="#main-content">{locale === "uz" ? "Asosiy mazmunga o‘tish" : locale === "ru" ? "К содержимому" : "Skip to content"}</a>
      <div className="container portal-nav-inner">
        <Link className="portal-brand" href="/"><img src="/icon.svg" width="32" height="32" alt="" />Tecsecure</Link>
        <nav className="portal-primary" aria-label={c.nav.primary} onMouseLeave={closeMega}>
          {primary.map(item => <div className="portal-primary-item" key={item.key} onMouseEnter={() => openMega(item.key)} onFocus={() => openMega(item.key)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) closeMega(); }}>
            <Link href={item.group.href} aria-current={isActive(pathname, item.active) ? "page" : undefined}>{item.group.title}</Link>
            {mega === item.key && <div className="portal-mega" onMouseEnter={() => openMega(item.key)}>
              {item.group.links.map(link => <Link href={link.href} key={link.href}><strong>{link.title}</strong><span>{link.hint}</span></Link>)}
            </div>}
          </div>)}
        </nav>
        <div className="portal-tools">
          <Link className="portal-icon-link portal-search-trigger" data-no-progress href="/search" aria-label={c.nav.search} title={c.nav.search} onClick={event => { if (event.metaKey || event.ctrlKey) return; event.preventDefault(); setSearching(true); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
            <span className="portal-search-label">{c.search.trigger}</span><kbd>Ctrl K</kbd>
          </Link>
          <HelpHeaderButton />
          {/* One button straight to the profile (a guest is sent on to sign in), the same as the phone's dock. */}
          <Link className="portal-account" href="/portal" aria-current={pathname.startsWith("/portal") ? "page" : undefined}><span className="portal-account-avatar" aria-hidden="true"><UiIcon name="user" size={16} /></span><span>{c.nav.account}</span></Link>
          <button ref={toggle} type="button" className="portal-icon-link portal-menu-toggle" aria-expanded={open} aria-controls="portal-menu" aria-label={open ? c.nav.close : c.nav.menu} onClick={() => setOpen(value => !value)}>
            <span className="portal-burger" data-open={open} aria-hidden="true"><i /><i /></span>
          </button>
        </div>
      </div>
    </header>

    {open && <>
      <button type="button" className="portal-sheet-scrim" aria-label={c.nav.close} onClick={() => setOpen(false)} />
      <div className="portal-sheet" id="portal-menu" role="dialog" aria-label={c.nav.menu}>
        <div className="portal-sheet-grip" aria-hidden="true" />
        <Link className="menu-join" href="/careers" onClick={() => setOpen(false)}>
          <span className="menu-join-icon" aria-hidden="true"><UiIcon name="briefcase" size={20} /></span>
          <span className="menu-join-text"><strong>{m.join}</strong><small>{m.joinLine}</small></span>
          <UiIcon name="chevronRight" size={18} />
        </Link>
        <div className="menu-groups">
          {menuGroups.map(group => <section className="menu-group" key={group.key} aria-label={group.title}>
            {group.title && <h2>{group.title}</h2>}
            <ul className="cab-group">{group.links.map(link => <li key={link.href}><Link className="cab-group-row" href={link.href} onClick={() => setOpen(false)}>
              {link.icon && <span className={`cab-tone tone-${link.tone}`} aria-hidden="true"><UiIcon name={link.icon} size={16} /></span>}
              <span className="cab-group-label">{link.title}</span>
              <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
            </Link></li>)}</ul>
          </section>)}
        </div>
        {/* Language, appearance and motion in one row: short labels, icons for the appearance. */}
        <div className="portal-sheet-prefs menu-prefs">
          <div className="segmented" role="group" aria-label={c.nav.language}>{languages.map(item => <button type="button" key={item.id} aria-pressed={locale === item.id} aria-label={item.label} title={item.label} onClick={() => setLocale(item.id)}>{item.id.toUpperCase()}</button>)}</div>
          <div className="segmented" role="group" aria-label={c.nav.theme}>
            {([["dark", "moon"], ["light", "sun"], ["system", "monitor"]] as const).map(([mode, icon]) => <button type="button" key={mode} aria-pressed={theme === mode} aria-label={c.nav[mode]} title={c.nav[mode]} onClick={() => setTheme(mode)}><UiIcon name={icon} size={16} /></button>)}
          </div>
          <label className="menu-motion"><span>{c.nav.motion}</span><input className="switch" type="checkbox" role="switch" checked={motion} onChange={event => { setMotionOff(!event.target.checked); setMotion(event.target.checked); }} /></label>
          <AppInstallButton />
        </div>
      </div>
    </>}

    <SearchPalette open={searching} onOpenChange={setSearching} />

    {isActive(pathname, ["/products"]) && <ShopCartButton typing={typing} />}
    {isActive(pathname, ["/services"]) && pathname !== "/services/cart" && <ServiceCartButton typing={typing} />}

    {/* The admin desk has its own menu; the customer dock would cover its content on a phone. */}
    {!isActive(pathname, ["/admin"]) && <nav className="mobile-dock" aria-label={c.nav.primary} data-typing={typing} style={{ "--dock-index": Math.max(dockIndex, 0), "--dock-count": dock.length } as React.CSSProperties}>
      {dockIndex >= 0 && <span className="mobile-dock-drop" aria-hidden="true" />}
      {dock.map((item, index) => <Link href={item.href} key={item.href} aria-current={index === dockIndex ? "page" : undefined}>
        <UiIcon name={item.icon} size={21} />
        <span>{item.title}</span>
      </Link>)}
    </nav>}
  </>;
}
