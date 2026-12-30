"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motionPreference } from "@/lib/motion";
import { homeLookFonts, type NewHomeLook } from "@/lib/home-look";

gsap.registerPlugin(ScrollTrigger);

/** An open menu, dialog or full-screen window scrolls by itself; the page behind it must stay still. */
const pageLocked = () => [document.documentElement, document.body].some((element) => getComputedStyle(element).overflowY === "hidden") || Boolean(document.querySelector("dialog[open]"));

/**
 * The new looks' slow page scroll (Lenis) and font. Mouse and trackpad only: phones keep their own scroll.
 * Stops with the motion switch in the site menu and goes away with the home page.
 */
export default function LookMotion({ look }: { look: NewHomeLook }) {
  useEffect(() => {
    const href = homeLookFonts[look];
    if (document.querySelector(`link[data-site-fonts="${CSS.escape(href)}"]`)) return;
    const link = document.createElement("link");
    link.dataset.siteFonts = href;
    link.rel = "stylesheet";
    link.href = href;
    link.media = "print";
    link.addEventListener("load", () => { link.media = "all"; }, { once: true });
    document.head.append(link);
  }, [look]);

  useEffect(() => {
    const motion = motionPreference();
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");
    let lenis: Lenis | null = null;
    const tick = (time: number) => lenis?.raf(time * 1000);
    const stop = () => {
      if (!lenis) return;
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenis = null;
    };
    const sync = () => {
      if (motion.matches || !mouse.matches) { stop(); return; }
      if (lenis) return;
      lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.9, anchors: true, allowNestedScroll: true, virtualScroll: () => !pageLocked() });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
    };
    sync();
    motion.addEventListener("change", sync);
    mouse.addEventListener("change", sync);
    // The coupon and images arrive later and move the blocks below them: measure the reveal points again.
    const main = document.getElementById("main-content");
    let timer = 0;
    const observer = new ResizeObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(() => ScrollTrigger.refresh(), 250); });
    if (main) observer.observe(main);
    return () => {
      stop();
      window.clearTimeout(timer);
      observer.disconnect();
      motion.removeEventListener("change", sync);
      mouse.removeEventListener("change", sync);
    };
  }, []);

  return null;
}
