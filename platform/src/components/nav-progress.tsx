"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Fired by code that navigates without a link click (router.push), so the bar can show for it too. */
export const NAVIGATE_EVENT = "tecsecure:navigate";
const SHOW_AFTER_MS = 150;
const GIVE_UP_MS = 8000;

function leavesPage(anchor: HTMLAnchorElement, event: MouseEvent) {
  // next/link cancels the browser's own navigation, so a cancelled click still counts; links that open
  // something on the page instead (the search dialog) carry data-no-progress.
  if (anchor.closest("[data-no-progress]")) return false;
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  if (url.pathname === window.location.pathname && url.search === window.location.search) return false;
  return true;
}

/**
 * A thin accent line at the top of the screen while a page is on its way. It appears only when a
 * navigation takes longer than 150 ms and leaves as soon as the new address is shown. With motion
 * off the line simply appears and disappears.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<"idle" | "run" | "done">("idle");
  const timers = useRef<number[]>([]);
  const pending = useRef(false);

  const clear = () => { timers.current.forEach(id => window.clearTimeout(id)); timers.current = []; };

  useEffect(() => {
    const start = () => {
      clear();
      pending.current = true;
      timers.current.push(window.setTimeout(() => { if (pending.current) setState("run"); }, SHOW_AFTER_MS));
      timers.current.push(window.setTimeout(() => { pending.current = false; setState("idle"); }, GIVE_UP_MS));
    };
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a");
      if (anchor instanceof HTMLAnchorElement && leavesPage(anchor, event)) start();
    };
    document.addEventListener("click", onClick);
    window.addEventListener(NAVIGATE_EVENT, start);
    window.addEventListener("popstate", start);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener(NAVIGATE_EVENT, start);
      window.removeEventListener("popstate", start);
      clear();
    };
  }, []);

  // A new address means the page has arrived.
  useEffect(() => {
    if (!pending.current) return;
    pending.current = false;
    clear();
    setState(current => current === "run" ? "done" : "idle");
    timers.current.push(window.setTimeout(() => setState("idle"), 320));
  }, [pathname, search]);

  return <div className="nav-progress" data-state={state} aria-hidden="true" />;
}
