"use client";

/**
 * AnimatedContent from React Bits (reactbits.dev, © David Haz, licence in ./LICENSE.md), cut down to the
 * scroll reveal this site uses. Changed here: content is visible in the server HTML and only what is still
 * below the screen is animated, so nothing flashes or stays hidden without script; motion follows the
 * site's own switch (lib/motion.ts).
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motionPreference } from "@/lib/motion";

gsap.registerPlugin(ScrollTrigger);

export default function AnimatedContent({ children, distance = 44, duration = 1.4, ease = "power2.out", threshold = 0.12, className }: {
  children: ReactNode; distance?: number; duration?: number; ease?: string; threshold?: number; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const motion = motionPreference();
    if (!el || motion.matches || el.getBoundingClientRect().top < window.innerHeight) return;
    const context = gsap.context(() => {
      gsap.fromTo(el, { y: distance, opacity: 0 }, {
        y: 0, opacity: 1, duration, ease, clearProps: "transform,opacity",
        scrollTrigger: { trigger: el, start: `top ${(1 - threshold) * 100}%`, once: true }
      });
    }, el);
    // Switching motion off in the menu shows everything at once.
    const stop = () => { if (motion.matches) context.revert(); };
    motion.addEventListener("change", stop);
    return () => { motion.removeEventListener("change", stop); context.revert(); };
  }, [distance, duration, ease, threshold]);
  return <div ref={ref} className={className}>{children}</div>;
}
