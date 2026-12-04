"use client";

import { useEffect, useMemo, useRef } from "react";
import { ART_THEMES, certificateArtSvg, legacyTheme, type ArtStat, type ArtTheme, type ArtVariant } from "@/lib/certificate-art";
import { motionPreference } from "@/lib/motion";

/**
 * A certificate's artwork, inline: the full composition (hero or card) or the small round badge.
 * The seal and the radar stand still. Only on the certificate page (`spinOnHover`) do they turn, while the
 * pointer rests on the art and motion is on in the site menu.
 */
export function CertificateArt({ slug, acronym, name, variant, stats, certified, accent, className, theme, spinOnHover = false }: {
  slug: string; acronym: string; name?: string; variant: ArtVariant; stats?: ArtStat[]; certified?: string; accent?: string; className?: string; theme?: ArtTheme; spinOnHover?: boolean;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const animate = spinOnHover && variant !== "small";
  const svg = useMemo(() => certificateArtSvg({
    slug, acronym, variant, stats, certified, animate,
    name: name ?? acronym,
    theme: theme ?? ART_THEMES[slug] ?? legacyTheme(accent ?? "#3a6fb0")
  }), [slug, acronym, name, variant, stats, certified, accent, animate, theme]);

  useEffect(() => {
    const element = box.current?.querySelector("svg");
    if (!element || !animate) return;
    const motion = motionPreference();
    let hovering = false;
    const apply = () => { if (hovering && !motion.matches) element.unpauseAnimations(); else element.pauseAnimations(); };
    const enter = () => { hovering = true; apply(); };
    const leave = () => { hovering = false; apply(); };
    apply();
    element.addEventListener("pointerenter", enter);
    element.addEventListener("pointerleave", leave);
    motion.addEventListener("change", apply);
    return () => { element.removeEventListener("pointerenter", enter); element.removeEventListener("pointerleave", leave); motion.removeEventListener("change", apply); };
  }, [svg, animate]);

  return <span ref={box} className={`cert-art cert-art-${variant}${className ? ` ${className}` : ""}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** The small round badge (seal and emblem), where a list needs one per row. */
export function CertificateBadge({ slug, acronym, level, size = 120, accent, legacyLabel, name, theme }: { slug: string; acronym: string; level: string; size?: number; accent?: string; legacyLabel?: string; name?: string; theme?: ArtTheme }) {
  return <span className="certificate-badge" style={{ width: size, height: size }}>
    <CertificateArt slug={slug} acronym={acronym} name={legacyLabel ? `${name ?? level} · ${legacyLabel}` : name ?? level} variant="small" accent={accent} theme={theme} />
  </span>;
}
