"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { SCRIPT_URL, SESSION_KEY, webApp } from "./telegram-bridge";
import { staffAppPath } from "@/lib/staff-app-links";
import { STAFF_APP_COOKIE } from "@/lib/staff-area";

/**
 * The staff Mini App opens the admin panel itself (its phone layout, same menu and rights). This marks the tab
 * as the staff app (Telegram back button, bottom tabs, no site header) and goes to the page the bot button or
 * the start parameter asked for.
 */
export function StaffAppEnter({ path }: { path: string | null }) {
  const router = useRouter();
  useEffect(() => {
    document.documentElement.dataset.tma = "staff";
    try { sessionStorage.setItem(SESSION_KEY, "staff"); } catch { /* only the Telegram buttons depend on it */ }
    // A browser-session cookie: if the staff session lapses, the panel sends this tab back to Telegram sign-in.
    document.cookie = `${STAFF_APP_COOKIE}=1; path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }, []);
  const go = () => {
    const telegram = webApp() as (ReturnType<typeof webApp> & { initDataUnsafe?: { start_param?: string } }) | undefined;
    telegram?.ready();
    telegram?.expand();
    router.replace(path ?? staffAppPath(telegram?.initDataUnsafe?.start_param));
  };
  return <>
    <Script src={SCRIPT_URL} strategy="afterInteractive" onReady={go} onError={go} />
    <div className="tma-shell tma-entry"><section className="tma-card"><img src="/icon-192.png" width="72" height="72" alt="" /></section></div>
  </>;
}
