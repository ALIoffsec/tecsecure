/**
 * Certificate artwork, drawn in code as layered SVG (no stock art, no web fonts). One builder returns
 * the markup as a string, so the same picture serves the page (inline), the share image (a data URI in
 * the OG route) and the small profile badge. Pure and deterministic: the same input draws the same art.
 *
 * Layers, back to front: the certificate's own gradient panel, its background pattern, a soft light,
 * the central emblem (3–4 layers of shade, light edges and inner detail), the round seal with text set
 * along its rim, then the acronym in a block display face built from squares, and the small lines.
 */
export type ArtVariant = "hero" | "card" | "small";
export type ArtStat = { label: string; value: string };
export type ArtTheme = { from: string; to: string; ink: string; glow: string; emblem: "fortress" | "tower" | "lock" | "lens" | "plain" };

export const ART_THEMES: Record<string, ArtTheme> = {
  tcna: { from: "#1f5fd6", to: "#38c8f0", ink: "#e9f8ff", glow: "#8fe8ff", emblem: "fortress" },
  tcsa: { from: "#0f8a5f", to: "#06281c", ink: "#e8fff5", glow: "#62ffb6", emblem: "tower" },
  tcpt: { from: "#d4283c", to: "#5b2bb5", ink: "#fff1f4", glow: "#ff86ad", emblem: "lock" },
  tcsd: { from: "#d9a520", to: "#2b2d33", ink: "#fff8e3", glow: "#ffd76e", emblem: "lens" }
};

/** A plain theme in one accent, for certificates from the older test exams. */
export function legacyTheme(accent: string): ArtTheme {
  return { from: accent, to: "#111827", ink: "#ffffff", glow: accent, emblem: "plain" };
}

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A small seeded generator, so a pattern looks random but never changes between renders. */
function seeded(seed: string) {
  let state = [...seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 2166136261);
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}

// The block display face: 5×7 cells per letter, drawn as squares (with a shade and a light step).
const GLYPHS: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"], B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"], D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"], F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#..##", "#...#", "#...#", ".####"], H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"], J: ["..###", "...#.", "...#.", "...#.", "#..#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"], L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"], N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."], P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"], R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."], T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."], V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"], X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."], Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"]
};

/** The acronym in the block face; returns the markup and its width. */
export function blockText(text: string, x: number, y: number, cell: number, ink: string, shade: string) {
  const gap = cell;
  let cursor = x;
  const back: string[] = [];
  const front: string[] = [];
  for (const char of text.toUpperCase()) {
    const glyph = GLYPHS[char];
    if (!glyph) { cursor += cell * 3; continue; }
    glyph.forEach((row, rowIndex) => [...row].forEach((on, column) => {
      if (on !== "#") return;
      const cx = cursor + column * cell, cy = y + rowIndex * cell, size = cell - 1;
      back.push(`<rect x="${cx + cell * .22}" y="${cy + cell * .22}" width="${size}" height="${size}" rx="${cell * .16}"/>`);
      front.push(`<rect x="${cx}" y="${cy}" width="${size}" height="${size}" rx="${cell * .16}"/>`);
    }));
    cursor += cell * 5 + gap;
  }
  const width = cursor - gap - x;
  return {
    width,
    markup: `<g fill="${shade}" fill-opacity=".5">${back.join("")}</g><g fill="${ink}">${front.join("")}</g>`
  };
}

function pattern(slug: string, theme: ArtTheme, width: number, height: number) {
  const random = seeded(slug);
  const ink = theme.ink;
  if (theme.emblem === "fortress") {
    // A network grid and a constellation of linked nodes.
    const grid: string[] = [];
    for (let x = 0; x <= width; x += 48) grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="${height}"/>`);
    for (let y = 0; y <= height; y += 48) grid.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}"/>`);
    const nodes = Array.from({ length: 16 }, () => [width * (.35 + random() * .63), height * (.06 + random() * .88)] as const);
    const links = nodes.slice(1).map(([x, y], index) => { const [px, py] = nodes[Math.floor(random() * (index + 1))]; return `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; });
    return `<g stroke="${ink}" stroke-opacity=".07" stroke-width="1">${grid.join("")}</g>`
      + `<g stroke="${theme.glow}" stroke-opacity=".35" stroke-width="1.6">${links.join("")}</g>`
      + `<g fill="${theme.glow}">${nodes.map(([x, y], index) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${index % 4 === 0 ? 5 : 3}" fill-opacity="${index % 4 === 0 ? .9 : .55}"/>`).join("")}</g>`;
  }
  if (theme.emblem === "tower") {
    // Radar waves and faint log lines.
    const waves = [120, 190, 260, 330, 400].map(r => `<circle cx="${width * .72}" cy="${height * .5}" r="${r}"/>`).join("");
    const logs = ["sshd[2231]: Failed password for root from 10.0.4.17", "auth: 14 failures in 60s, source 10.0.4.17", "EventID 4625  logon failure  user=admin", "ALERT  brute force suspected  rule 5712", "timeline 02:14:07 first failure  02:16:41 success"]
      .map((line, index) => `<text x="${width * .36}" y="${70 + index * 34}">${esc(line)}</text>`).join("");
    return `<g fill="none" stroke="${theme.glow}" stroke-opacity=".16" stroke-width="2">${waves}</g>`
      + `<g fill="${ink}" fill-opacity=".13" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="17">${logs}</g>`;
  }
  if (theme.emblem === "lock") {
    // Lock tumblers and a code fragment.
    const pins = Array.from({ length: 7 }, (_, index) => `<rect x="${width * .4 + index * 46}" y="${height * .78 - (random() * 60 + 20)}" width="22" height="${random() * 60 + 40}" rx="6"/>`).join("");
    const code = ["for (const p of ports) probe(host, p);", "if (resp.headers['server']) fingerprint();", "SELECT * FROM users WHERE id = '1' OR '1'='1'", "GetUserSPNs.py -request corp.local/svc", "kerberoast → hashcat -m 13100"]
      .map((line, index) => `<text x="${width * .38}" y="${64 + index * 32}">${esc(line)}</text>`).join("");
    return `<g fill="${ink}" fill-opacity=".1">${pins}</g><g fill="none" stroke="${ink}" stroke-opacity=".08" stroke-width="18"><circle cx="${width * .86}" cy="${height * .82}" r="120"/></g>`
      + `<g fill="${ink}" fill-opacity=".12" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="17">${code}</g>`;
  }
  if (theme.emblem === "lens") {
    // A floor plan with camera fields of view, and large aperture blades.
    const rooms = `<rect x="${width * .42}" y="46" width="300" height="200"/><rect x="${width * .42 + 300}" y="46" width="220" height="200"/><rect x="${width * .42}" y="246" width="520" height="170"/>`
      + `<path d="M${width * .42 + 300} 140 a40 40 0 0 1 40 40"/><path d="M${width * .42 + 120} 246 a40 40 0 0 0 40 -40"/>`;
    const cones = `<path d="M${width * .44} 60 l160 70 l-40 90 Z"/><path d="M${width * .42 + 510} 60 l-150 90 l70 70 Z"/>`;
    return `<g fill="none" stroke="${ink}" stroke-opacity=".14" stroke-width="2">${rooms}</g><g fill="${theme.glow}" fill-opacity=".1">${cones}</g>`;
  }
  return `<g fill="none" stroke="${ink}" stroke-opacity=".12" stroke-dasharray="4 10" stroke-width="2"><circle cx="${width * .7}" cy="${height * .5}" r="220"/></g>`;
}

/** The central emblem, drawn around (0, 0), about 460 units across. */
function emblem(theme: ArtTheme, id: string) {
  const { ink, glow } = theme;
  const metal = `url(#${id}-metal)`;
  if (theme.emblem === "fortress") {
    const hex = (r: number) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i - Math.PI / 2; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`; }).join(" ");
    const vertices = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i - Math.PI / 2; return [Math.cos(a) * 200, Math.sin(a) * 200] as const; });
    return `<ellipse cx="0" cy="228" rx="190" ry="26" fill="#000" fill-opacity=".28"/>`
      + `<polygon points="${hex(212)}" fill="${metal}" stroke="${ink}" stroke-opacity=".7" stroke-width="5"/>`
      + `<polygon points="${hex(178)}" fill="none" stroke="${ink}" stroke-opacity=".55" stroke-width="16" stroke-dasharray="22 12"/>`
      + `<polygon points="${hex(150)}" fill="#000" fill-opacity=".22" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>`
      + `<g stroke="${glow}" stroke-width="7" stroke-linecap="round" filter="url(#${id}-glow)">${vertices.map(([x, y]) => `<line x1="0" y1="0" x2="${(x * .74).toFixed(1)}" y2="${(y * .74).toFixed(1)}"/>`).join("")}</g>`
      + vertices.map(([x, y]) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="22" fill="${metal}" stroke="${ink}" stroke-width="3"/><circle r="9" fill="${glow}"/></g>`).join("")
      + `<g><rect x="-92" y="-46" width="184" height="92" rx="18" fill="#0b1630" stroke="${ink}" stroke-opacity=".8" stroke-width="4"/>`
      + `<rect x="-84" y="-40" width="168" height="22" rx="10" fill="#fff" fill-opacity=".16"/>`
      + `<line x1="-56" y1="-46" x2="-70" y2="-104" stroke="${ink}" stroke-width="7" stroke-linecap="round"/><line x1="56" y1="-46" x2="70" y2="-104" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>`
      + `<circle cx="-70" cy="-108" r="7" fill="${glow}"/><circle cx="70" cy="-108" r="7" fill="${glow}"/>`
      + [-54, -24, 6, 36].map((x, i) => `<circle cx="${x}" cy="12" r="8" fill="${i % 2 ? "#5cff9d" : glow}" filter="url(#${id}-glow)"/>`).join("")
      + `<rect x="54" y="4" width="26" height="16" rx="4" fill="${ink}" fill-opacity=".5"/></g>`;
  }
  if (theme.emblem === "tower") {
    return `<g>${"__SPIN__"}`
      + `<path d="M0 -150 L0 -390 A240 240 0 0 1 170 -320 Z" fill="url(#${id}-beam)"/>`
      + `<path d="M0 -150 L-170 -320 A240 240 0 0 1 -60 -380 Z" fill="url(#${id}-beam)" opacity=".45"/></g>`
      + `<ellipse cx="0" cy="232" rx="170" ry="24" fill="#000" fill-opacity=".3"/>`
      + `<path d="M-96 226 L-40 -44 L40 -44 L96 226 Z" fill="${metal}" stroke="${ink}" stroke-opacity=".7" stroke-width="5"/>`
      + `<g stroke="${ink}" stroke-opacity=".45" stroke-width="5"><line x1="-82" y1="160" x2="66" y2="60"/><line x1="82" y1="160" x2="-66" y2="60"/><line x1="-64" y1="80" x2="50" y2="0"/><line x1="64" y1="80" x2="-50" y2="0"/></g>`
      + `<rect x="-112" y="-86" width="224" height="46" rx="12" fill="#0b2a1f" stroke="${ink}" stroke-opacity=".8" stroke-width="4"/>`
      + `<rect x="-104" y="-80" width="208" height="12" rx="6" fill="#fff" fill-opacity=".18"/>`
      + `<path d="M-60 -86 L0 -136 L60 -86 Z" fill="${metal}" stroke="${ink}" stroke-width="4"/>`
      + `<path d="M-52 -150 A52 28 0 0 0 52 -150" fill="none" stroke="${glow}" stroke-width="8" filter="url(#${id}-glow)"/><line x1="0" y1="-150" x2="0" y2="-136" stroke="${ink}" stroke-width="6"/>`
      + `<g transform="translate(0 70)"><path d="M0 -62 L54 -42 V2 C54 34 30 54 0 66 C-30 54 -54 34 -54 2 V-42 Z" fill="#0b2a1f" stroke="${glow}" stroke-width="6"/>`
      + `<path d="M-22 2 L-6 18 L24 -14" fill="none" stroke="${glow}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" filter="url(#${id}-glow)"/></g>`;
  }
  if (theme.emblem === "lock") {
    const sparks = Array.from({ length: 12 }, (_, i) => {
      const a = -1.2 + i * .22, r = 236 + (i % 3) * 22;
      return `<rect x="${(Math.cos(a) * r).toFixed(1)}" y="${(Math.sin(a) * r).toFixed(1)}" width="${i % 2 ? 16 : 10}" height="8" rx="2" fill="${i % 3 ? glow : ink}" fill-opacity="${(.4 + (i % 4) * .15).toFixed(2)}"/>`;
    }).join("");
    return `<ellipse cx="0" cy="232" rx="180" ry="24" fill="#000" fill-opacity=".3"/>`
      + `<path d="M-86 -30 V-112 A86 86 0 0 1 86 -112 V-30" fill="none" stroke="${metal}" stroke-width="40" stroke-linecap="round"/>`
      + `<path d="M-86 -30 V-112 A86 86 0 0 1 86 -112 V-30" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="6" stroke-linecap="round" transform="translate(-10 0)"/>`
      + `<rect x="-150" y="-40" width="300" height="250" rx="42" fill="${metal}" stroke="${ink}" stroke-opacity=".75" stroke-width="5"/>`
      + `<rect x="-128" y="-20" width="256" height="210" rx="32" fill="#000" fill-opacity=".22"/>`
      + `<rect x="-138" y="-32" width="276" height="26" rx="13" fill="#fff" fill-opacity=".18"/>`
      + `<circle cx="0" cy="70" r="30" fill="#14051f"/><path d="M-16 84 L-24 150 H24 L16 84 Z" fill="#14051f"/>`
      + `<g transform="translate(20 60) rotate(-36)"><circle cx="-170" cy="0" r="48" fill="none" stroke="${glow}" stroke-width="20" filter="url(#${id}-glow)"/><circle cx="-170" cy="0" r="48" fill="none" stroke="${ink}" stroke-width="6"/>`
      + `<rect x="-124" y="-14" width="300" height="28" rx="10" fill="${ink}"/><rect x="-124" y="-14" width="300" height="9" rx="4" fill="#fff" fill-opacity=".5"/>`
      + `<path d="M120 14 v34 h22 v-20 h20 v32 h22 v-46 Z" fill="${ink}"/></g>`
      + sparks;
  }
  if (theme.emblem === "lens") {
    const blades = Array.from({ length: 8 }, (_, i) => `<path d="M0 -150 L106 -106 L44 -18 Z" transform="rotate(${i * 45})" fill="#1c1d22" stroke="${ink}" stroke-opacity=".45" stroke-width="2"/>`).join("");
    return `<ellipse cx="0" cy="236" rx="190" ry="24" fill="#000" fill-opacity=".32"/>`
      + `<circle r="226" fill="#16171c" stroke="${ink}" stroke-opacity=".6" stroke-width="4"/>`
      + `<circle r="206" fill="none" stroke="${glow}" stroke-opacity=".7" stroke-width="12" stroke-dasharray="3 7"/>`
      + `<circle r="184" fill="${metal}" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>`
      + `<circle r="158" fill="url(#${id}-glass)"/>`
      + `<g>${blades}</g>`
      + `<circle r="52" fill="#05070c" stroke="${glow}" stroke-width="4"/>`
      + `<path d="M-120 -64 A140 140 0 0 1 40 -136" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="10" stroke-linecap="round"/>`
      + `<circle cx="22" cy="-22" r="12" fill="#fff" fill-opacity=".8"/><circle cx="-18" cy="14" r="5" fill="#fff" fill-opacity=".5"/>`;
  }
  return `<circle r="190" fill="${metal}" stroke="${ink}" stroke-opacity=".6" stroke-width="5"/><circle r="140" fill="none" stroke="${ink}" stroke-opacity=".4" stroke-width="3" stroke-dasharray="6 10"/>`;
}

/** The round seal: double ring, text set along the rim, the Tecsecure shield in the middle. */
function seal(id: string, cx: number, cy: number, r: number, text: string, theme: ArtTheme, spin: boolean, mark = true) {
  const tr = r - 18;
  const turn = spin ? `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="40s" repeatCount="indefinite"/>` : "";
  return `<g transform="translate(${cx} ${cy})">`
    + `<circle r="${r}" fill="#000" fill-opacity="${mark ? .25 : 0}" stroke="${theme.ink}" stroke-opacity=".8" stroke-width="3"/>`
    + `<circle r="${r - 34}" fill="none" stroke="${theme.ink}" stroke-opacity=".5" stroke-width="2"/>`
    + `<path id="${id}-rim" d="M ${-tr} 0 A ${tr} ${tr} 0 1 1 ${tr} 0 A ${tr} ${tr} 0 1 1 ${-tr} 0" fill="none"/>`
    + `<g>${turn}<text fill="${theme.ink}" font-size="${Math.max(10, Math.round(r * .14))}" font-weight="700" letter-spacing="${(r * .014).toFixed(2)}" font-family="Manrope, system-ui, sans-serif" textLength="${(2 * Math.PI * tr * .97).toFixed(0)}" lengthAdjust="spacingAndGlyphs"><textPath href="#${id}-rim">${esc(text)}</textPath></text></g>`
    + (mark ? "" : "</g>") + (mark ? `<g transform="scale(${(r / 90).toFixed(3)})"><path d="M0 -34 L28 -23 V2 C28 20 15 32 0 38 C-15 32 -28 20 -28 2 V-23 Z" fill="${theme.glow}" fill-opacity=".3" stroke="${theme.ink}" stroke-width="4" stroke-linejoin="round"/><path d="M-14 -8 H14 M0 -8 V20" stroke="${theme.ink}" stroke-width="5" stroke-linecap="round"/></g></g>` : "");
}

function defs(id: string, theme: ArtTheme) {
  return `<defs>`
    + `<linearGradient id="${id}-panel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${theme.from}"/><stop offset="1" stop-color="${theme.to}"/></linearGradient>`
    + `<radialGradient id="${id}-light" cx=".2" cy=".1" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="${id}-vignette" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>`
    + `<linearGradient id="${id}-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".42"/><stop offset=".45" stop-color="${theme.from}" stop-opacity=".9"/><stop offset="1" stop-color="#05070c" stop-opacity=".9"/></linearGradient>`
    + `<radialGradient id="${id}-glass" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${theme.glow}" stop-opacity=".55"/><stop offset=".55" stop-color="#0b1630"/><stop offset="1" stop-color="#020308"/></radialGradient>`
    + `<linearGradient id="${id}-beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${theme.glow}" stop-opacity=".55"/><stop offset="1" stop-color="${theme.glow}" stop-opacity="0"/></linearGradient>`
    + `<filter id="${id}-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
    + `<clipPath id="${id}-clip"><rect width="1200" height="630" rx="36"/></clipPath>`
    + `<clipPath id="${id}-round"><circle cx="200" cy="200" r="196"/></clipPath>`
    + `</defs>`;
}

export type ArtInput = {
  slug: string; acronym: string; name: string; variant: ArtVariant; theme?: ArtTheme;
  /** Under the acronym, e.g. "TECSECURE CERTIFIED"; and the full name under it. */
  certified?: string;
  stats?: ArtStat[];
  /** Leave the small text out (the share image sets its own text); the block acronym stays. */
  textless?: boolean;
  /** Turn on the slow seal and radar motion (inline on the page only). */
  animate?: boolean;
  /** A commissioned illustration can take the emblem's place later. */
  heroArt?: string;
};

/** The certificate's artwork as SVG markup. */
export function certificateArtSvg(input: ArtInput): string {
  const spin = input.animate ? `<animateTransform attributeName="transform" type="rotate" from="0 0 -150" to="360 0 -150" dur="7s" repeatCount="indefinite"/>` : "";
  const theme = input.theme ?? ART_THEMES[input.slug] ?? legacyTheme("#3a6fb0");
  const id = `ca-${input.slug.replace(/[^a-z0-9]/gi, "")}-${input.variant}`;
  const sealText = `TECSECURE · ${input.acronym} · ${input.name.toUpperCase()} · `;
  if (input.variant === "small") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="${esc(`${input.acronym} — ${input.name}`)}">${defs(id, theme)}`
      + `<circle cx="200" cy="200" r="196" fill="url(#${id}-panel)"/>`
      + `<g clip-path="url(#${id}-round)"><circle cx="200" cy="200" r="196" fill="url(#${id}-light)"/>`
      + `<g transform="translate(200 214) scale(.5)">${input.heroArt ?? emblem(theme, id).replace("__SPIN__", spin)}</g><circle cx="200" cy="200" r="196" fill="url(#${id}-vignette)"/></g>`
      + seal(id, 200, 200, 186, sealText, theme, Boolean(input.animate), false)
      + `<circle cx="200" cy="200" r="195" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/></svg>`;
  }
  const width = 1200, height = 630;
  const acronym = blockText(input.acronym, 84, 236, input.acronym.length > 4 ? 18 : 22, theme.ink, "#000");
  const stats = input.variant === "hero" && input.stats?.length && !input.textless
    ? `<g font-family="Manrope, system-ui, sans-serif">${input.stats.slice(0, 4).map((stat, index) => `<g transform="translate(${84 + index * 160} 560)"><text fill="${theme.ink}" fill-opacity=".7" font-size="15" letter-spacing="1.5">${esc(stat.label.toUpperCase())}</text><text y="30" fill="${theme.ink}" font-size="24" font-weight="800">${esc(stat.value)}</text></g>`).join("")}</g>`
    : "";
  const labels = input.textless ? "" : `<g font-family="Manrope, system-ui, sans-serif"><text x="86" y="440" fill="${theme.ink}" fill-opacity=".85" font-size="18" font-weight="700" letter-spacing="5">${esc((input.certified ?? "TECSECURE CERTIFIED").toUpperCase())}</text>`
    + `<text x="86" y="478" fill="${theme.ink}" font-size="26" font-weight="700">${esc(input.name)}</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(`${input.acronym} — ${input.name}`)}">${defs(id, theme)}`
    + `<g clip-path="url(#${id}-clip)">`
    + `<rect width="${width}" height="${height}" fill="url(#${id}-panel)"/>`
    + pattern(input.slug, theme, width, height)
    + `<rect width="${width}" height="${height}" fill="url(#${id}-light)"/>`
    + `<g transform="translate(888 318) scale(.92)">${input.heroArt ?? emblem(theme, id).replace("__SPIN__", spin)}</g>`
    + `<rect width="${width}" height="${height}" fill="url(#${id}-vignette)"/>`
    + `</g>`
    + seal(id, 150, 128, 82, input.textless ? "" : sealText, theme, Boolean(input.animate))
    + acronym.markup + labels + stats
    + `<rect x="1.5" y="1.5" width="${width - 3}" height="${height - 3}" rx="35" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3"/>`
    + `</svg>`;
}

/** The same artwork as a data URI (for the share image). */
export function certificateArtDataUri(input: ArtInput) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(certificateArtSvg(input))}`;
}
