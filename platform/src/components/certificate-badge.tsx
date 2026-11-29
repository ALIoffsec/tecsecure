"use client";

import { useEffect, useMemo, useRef } from "react";
import { ART_THEMES, certificateArtSvg, legacyTheme, type ArtStat, type ArtVariant } from "@/lib/certificate-art";
import { getRoleCertification } from "@/lib/role-certifications";
import { motionPreference } from "@/lib/motion";

/** The certificate's name for the seal and the caption: the English title without the brand word. */
function artName(slug: string, fallback: string) {
  const role = getRoleCertification(slug);
  return role ? role.title.en.replace(/^Tecsecure\s+Certified\s+/i, "") : fallback;
}

/**
 * A certificate's artwork, inline: the full composition (hero or card) or the small round badge.
 * The seal and the radar turn slowly; with motion off in the site menu they stand still.
 */
export function CertificateArt({ slug, acronym, name, variant, stats, certified, accent, className }: {
  slug: string; acronym: string; name?: string; variant: ArtVariant; stats?: ArtStat[]; certified?: string; accent?: string; className?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const animate = variant !== "small";
  const svg = useMemo(() => certificateArtSvg({
    slug, acronym, variant, stats, certified, animate,
    name: artName(slug, name ?? acronym),
    theme: ART_THEMES[slug] ?? legacyTheme(accent ?? "#3a6fb0")
  }), [slug, acronym, name, variant, stats, certified, accent, animate]);

  useEffect(() => {
    const element = box.current?.querySelector("svg");
    if (!element || !animate) return;
    const motion = motionPreference();
    const apply = () => { if (motion.matches) element.pauseAnimations(); else element.unpauseAnimations(); };
    apply();
    motion.addEventListener("change", apply);
    return () => motion.removeEventListener("change", apply);
  }, [svg, animate]);

  return <span ref={box} className={`cert-art cert-art-${variant}${className ? ` ${className}` : ""}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** The small round badge (seal and emblem), where a list needs one per row. */
export function CertificateBadge({ slug, acronym, level, size = 120, accent, legacyLabel, name }: { slug: string; acronym: string; level: string; size?: number; accent?: string; legacyLabel?: string; name?: string }) {
  return <span className="certificate-badge" style={{ width: size, height: size }}>
    <CertificateArt slug={slug} acronym={acronym} name={legacyLabel ? `${name ?? level} · ${legacyLabel}` : name ?? level} variant="small" accent={accent} />
  </span>;
}
