"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The site's header, footer, intro and effects. Left out on /tg (the Telegram Mini Apps) and /shop (the seller app in a browser), which draw their own frame. */
export function SiteChrome({ children, outsideAdmin = false }: { children: ReactNode; outsideAdmin?: boolean }) {
  const pathname = usePathname();
  const ownApp = pathname === "/tg" || pathname.startsWith("/tg/") || pathname === "/shop";
  // The admin desk has its own side menu: the site footer, its blocks and the help button stay out of it.
  const admin = pathname === "/admin" || pathname.startsWith("/admin/");
  return ownApp || (outsideAdmin && admin) ? null : <>{children}</>;
}
