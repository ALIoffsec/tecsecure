"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useSitePreferences } from "./site-preferences";
import { pushSupported, syncPushSubscription } from "@/lib/push-client";

/**
 * Keeps this browser's push address on the server once notifications are allowed: on the first page of a
 * visit, and again on entering the profile, so a subscription made as a guest joins the account after
 * sign-in. It never asks for permission itself.
 */
export function PushSync() {
  const pathname = usePathname() ?? "";
  const { locale } = useSitePreferences();
  useEffect(() => {
    if (!pushSupported() || Notification.permission !== "granted") return;
    const key = `tecsecure-push-linked:${pathname.startsWith("/portal") ? "portal" : "site"}`;
    try { if (window.sessionStorage.getItem(key)) return; } catch { /* sync anyway */ }
    // Remembered only once it worked, so a failed try is repeated on the next page.
    void syncPushSubscription(locale).then(ok => { if (ok) try { window.sessionStorage.setItem(key, "1"); } catch { /* it is synced again */ } });
  }, [pathname, locale]);
  return null;
}
