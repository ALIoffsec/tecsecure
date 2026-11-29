"use client";

import { useId } from "react";

type Art = { from: string; to: string; ink: string; shape: "hexagon" | "radar" | "shield" | "lens" };

/** Each role certificate's own shape, colour pair and motif, drawn in code. */
const arts: Record<string, Art> = {
  tcna: { from: "#1f6fe0", to: "#22c3e6", ink: "#e8f6ff", shape: "hexagon" },
  tcsa: { from: "#b4232f", to: "#f29b2b", ink: "#fff3e6", shape: "radar" },
  tcpt: { from: "#0f6b4f", to: "#7bd448", ink: "#effde8", shape: "shield" },
  tcsd: { from: "#0f766e", to: "#e2b13c", ink: "#fff8e6", shape: "lens" }
};

function Motif({ shape, ink }: { shape: Art["shape"]; ink: string }) {
  if (shape === "hexagon") {
    // Network nodes: a ring of six hosts linked through a core switch.
    const nodes = Array.from({ length: 6 }, (_, index) => {
      const angle = (Math.PI / 3) * index - Math.PI / 2;
      return [60 + Math.cos(angle) * 30, 56 + Math.sin(angle) * 30] as const;
    });
    return <g stroke={ink} strokeOpacity=".55" fill="none" strokeWidth="1.4">
      {nodes.map(([x, y], index) => <line key={`l${index}`} x1="60" y1="56" x2={x} y2={y} />)}
      <polygon points={nodes.map(([x, y]) => `${x},${y}`).join(" ")} strokeOpacity=".35" />
      {nodes.map(([x, y], index) => <circle key={`n${index}`} cx={x} cy={y} r="3.6" fill={ink} fillOpacity=".85" stroke="none" />)}
      <rect x="54" y="50" width="12" height="12" rx="3" fill={ink} stroke="none" />
    </g>;
  }
  if (shape === "radar") {
    // A radar sweep with three contacts: watching for what does not belong.
    return <g fill="none" stroke={ink}>
      {[12, 22, 32].map(r => <circle key={r} cx="60" cy="56" r={r} strokeOpacity=".4" strokeWidth="1.2" />)}
      <path d="M60 56 L60 24 A32 32 0 0 1 88 40 Z" fill={ink} fillOpacity=".28" stroke="none" />
      <line x1="60" y1="56" x2="88" y2="40" strokeWidth="1.6" />
      <circle cx="74" cy="44" r="2.8" fill={ink} stroke="none" />
      <circle cx="46" cy="66" r="2.2" fill={ink} fillOpacity=".7" stroke="none" />
      <circle cx="66" cy="74" r="2.2" fill={ink} fillOpacity=".7" stroke="none" />
    </g>;
  }
  if (shape === "shield") {
    // A key over a shield: getting in, the way an attacker would.
    return <g fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round">
      <path d="M60 26 L84 35 V55 C84 70 73 80 60 86 C47 80 36 70 36 55 V35 Z" strokeOpacity=".5" />
      <circle cx="52" cy="50" r="8" fill={ink} fillOpacity=".2" />
      <path d="M58 56 L74 72 M68 66 L72 62 M72 70 L76 66" />
    </g>;
  }
  // A lens with six aperture blades: seeing the whole site.
  return <g fill="none" stroke={ink} strokeWidth="1.3">
    <circle cx="60" cy="56" r="30" strokeOpacity=".45" />
    <circle cx="60" cy="56" r="21" strokeOpacity=".7" />
    {Array.from({ length: 6 }, (_, index) => {
      const a = (Math.PI / 3) * index;
      const x1 = 60 + Math.cos(a) * 21, y1 = 56 + Math.sin(a) * 21;
      const x2 = 60 + Math.cos(a + 1.9) * 8, y2 = 56 + Math.sin(a + 1.9) * 8;
      return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} strokeOpacity=".8" />;
    })}
    <circle cx="60" cy="56" r="6" fill={ink} fillOpacity=".9" stroke="none" />
    <circle cx="70" cy="45" r="3" fill={ink} fillOpacity=".5" stroke="none" />
  </g>;
}

function outline(shape: Art["shape"] | "legacy") {
  switch (shape) {
    case "hexagon": return "M60 4 L108 31 V89 L60 116 L12 89 V31 Z";
    case "shield": return "M60 4 L108 20 V62 C108 92 86 108 60 118 C34 108 12 92 12 62 V20 Z";
    case "lens": case "radar": case "legacy": return "M60 4 A56 56 0 1 1 59.9 4 Z";
  }
}

/**
 * A certificate's badge, drawn in code: its own shape, colours and motif, the acronym large and the
 * level under it, with glass depth (a light top edge and a soft inner shade). Certificates from the
 * older test exams get a plain round badge in their own accent, marked as the previous programme.
 */
export function CertificateBadge({ slug, acronym, level, size = 120, accent, legacyLabel }: { slug: string; acronym: string; level: string; size?: number; accent?: string; legacyLabel?: string }) {
  const id = useId().replace(/:/g, "");
  const art = arts[slug];
  const from = art?.from ?? accent ?? "#3a6fb0";
  const to = art?.to ?? `${accent ?? "#3a6fb0"}99`;
  const ink = art?.ink ?? "#ffffff";
  const path = outline(art?.shape ?? "legacy");
  return <svg className="certificate-badge" width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${acronym} · ${level}`}>
    <defs>
      <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>
      <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <radialGradient id={`${id}-shade`} cx=".5" cy=".85" r=".7"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".28" /></radialGradient>
      <clipPath id={`${id}-clip`}><path d={path} /></clipPath>
    </defs>
    <path d={path} fill={`url(#${id}-fill)`} />
    <g clipPath={`url(#${id}-clip)`}>
      {art ? <Motif shape={art.shape} ink={ink} /> : <circle cx="60" cy="56" r="30" fill="none" stroke={ink} strokeOpacity=".35" strokeDasharray="3 5" />}
      <rect x="0" y="0" width="120" height="120" fill={`url(#${id}-shade)`} />
      <rect x="0" y="0" width="120" height="60" fill={`url(#${id}-shine)`} />
    </g>
    <path d={path} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" />
    <text x="60" y={art ? 100 : 62} textAnchor="middle" fill={ink} fontSize={acronym.length > 5 ? 13 : 17} fontWeight="800" letterSpacing="1.2" style={{ fontFamily: "Manrope, system-ui, sans-serif" }}>{acronym}</text>
    <text x="60" y={art ? 110 : 76} textAnchor="middle" fill={ink} fillOpacity=".85" fontSize="7" fontWeight="600" letterSpacing=".6">{(legacyLabel ?? level).toUpperCase()}</text>
  </svg>;
}
