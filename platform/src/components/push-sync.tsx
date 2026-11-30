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
    const key = `tecsecure-push-sync:${pathname.startsWith("/portal") ? "portal" : "site"}`;
    try { if (window.sessionStorage.getItem(key)) return; window.sessionStorage.setItem(key, "1"); } catch { /* sync anyway */ }
    void syncPushSubscription(locale).catch(() => false);
  }, [pathname, locale]);
  return null;
}
