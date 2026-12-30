"use client";

/**
 * SplitText from React Bits (reactbits.dev, © David Haz, licence in ./LICENSE.md), cut down to a slow
 * word-by-word rise for headings. Changed here: the heading is visible in the server HTML, only headings
 * below the screen are split, the plain text comes back once the words have settled, and motion follows
 * the site's own switch (lib/motion.ts).
 */
import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText as GSAPSplitText } from "gsap/SplitText";
import { motionPreference } from "@/lib/motion";

gsap.registerPlugin(ScrollTrigger, GSAPSplitText);

function Heading({ text, tag: Tag, className, delay, duration, ease }: Required<Pick<Props, "text" | "tag" | "delay" | "duration" | "ease">> & { className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const motion = motionPreference();
    if (!el || motion.matches || el.getBoundingClientRect().top < window.innerHeight) return;
    const split = new GSAPSplitText(el, { type: "words", wordsClass: "split-word" });
    const tween = gsap.fromTo(split.words, { yPercent: 55, opacity: 0 }, {
      yPercent: 0, opacity: 1, duration, ease, stagger: delay / 1000,
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
      onComplete: () => { split.revert(); }
    });
    const finish = () => { tween.scrollTrigger?.kill(); tween.kill(); split.revert(); };
    const stop = () => { if (motion.matches) finish(); };
    motion.addEventListener("change", stop);
    return () => { motion.removeEventListener("change", stop); finish(); };
  }, [delay, duration, ease]);
  return <Tag ref={ref} className={className}>{text}</Tag>;
}

type Props = { text: string; tag?: "h2" | "h3"; className?: string; /** ms between words */ delay?: number; /** seconds per word */ duration?: number; ease?: string };

export default function SplitText({ text, tag = "h2", className, delay = 110, duration = 1.2, ease = "power3.out" }: Props) {
  // A new text (language switch) is a new heading, so the split pieces never meet React's own update.
  return <Heading key={text} text={text} tag={tag} className={className} delay={delay} duration={duration} ease={ease} />;
}
