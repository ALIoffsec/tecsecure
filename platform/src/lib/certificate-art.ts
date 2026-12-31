/**
 * Certificate artwork: a rendered picture of the certificate's emblem (public/learning-assets/certificates)
 * with everything written on it drawn in code as SVG, so names, acronyms and numbers stay sharp and editable.
 * One builder returns the markup as a string, so the same artwork serves the page (inline), the share image
 * (a data URI in the OG route) and the small profile badge. Pure: the same input draws the same art.
 *
 * Layers, back to front: a panel in the colours of the picture's own left edge, the picture fading into it,
 * the round seal with text set along its rim, the acronym in a block display face, then the small lines.
 * Certificates from the older test exams have no picture and keep a plain drawn disc.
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

/** The rendered emblems. `edge` is the left edge of each picture from top to bottom: the panel continues it. */
const PICTURES: Partial<Record<ArtTheme["emblem"], { file: string; edge: [string, string, string]; art: string }>> = {
  fortress: { file: "fortress", edge: ["#000e46", "#032d8f", "#001d6e"], art: "tcna" },
  tower: { file: "tower", edge: ["#003a2a", "#00211a", "#001a14"], art: "tcsa" },
  lock: { file: "lock", edge: ["#691a2b", "#691229", "#131848"], art: "tcpt" },
  lens: { file: "lens", edge: ["#6b5836", "#4a3f31", "#2e2a26"], art: "tcsd" }
};

/** Address of the picture behind an emblem, or null for the plain one. */
export function certificatePicture(emblem: ArtTheme["emblem"]) {
  const picture = PICTURES[emblem];
  return picture ? `/learning-assets/certificates/${picture.file}.webp` : null;
}

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The block display face: 5×7 cells per letter, drawn as joined squares over a soft shade.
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
      const cx = cursor + column * cell, cy = y + rowIndex * cell, size = cell * 1.1; // a little overlap joins the cells into solid letters
      back.push(`<rect x="${cx + cell * .22}" y="${cy + cell * .22}" width="${size}" height="${size}"/>`);
      front.push(`<rect x="${cx}" y="${cy}" width="${size}" height="${size}"/>`);
    }));
    cursor += cell * 5 + gap;
  }
  const width = cursor - gap - x;
  return {
    width,
    markup: `<g fill="${shade}" fill-opacity=".5">${back.join("")}</g><g fill="${ink}">${front.join("")}</g>`
  };
}

/** The plain disc of certificates without a picture, drawn around (0, 0). */
function plainEmblem(theme: ArtTheme, id: string) {
  return `<circle r="190" fill="url(#${id}-metal)" stroke="${theme.ink}" stroke-opacity=".6" stroke-width="5"/><circle r="140" fill="none" stroke="${theme.ink}" stroke-opacity=".4" stroke-width="3" stroke-dasharray="6 10"/>`;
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

function defs(id: string, theme: ArtTheme, edge?: readonly string[]) {
  return `<defs>`
    + (edge
      ? `<linearGradient id="${id}-panel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${edge[0]}"/><stop offset=".5" stop-color="${edge[1]}"/><stop offset="1" stop-color="${edge[2]}"/></linearGradient>`
      : `<linearGradient id="${id}-panel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${theme.from}"/><stop offset="1" stop-color="${theme.to}"/></linearGradient>`)
    + `<linearGradient id="${id}-tint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${theme.from}"/><stop offset="1" stop-color="${theme.to}"/></linearGradient>`
    + `<linearGradient id="${id}-fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000"/><stop offset=".22" stop-color="#fff"/></linearGradient>`
    + `<mask id="${id}-edge" maskUnits="userSpaceOnUse" x="570" y="0" width="630" height="630"><rect x="570" y="0" width="630" height="630" fill="url(#${id}-fade)"/></mask>`
    + `<radialGradient id="${id}-light" cx=".2" cy=".1" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="${id}-vignette" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>`
    + `<linearGradient id="${id}-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".42"/><stop offset=".45" stop-color="${theme.from}" stop-opacity=".9"/><stop offset="1" stop-color="#05070c" stop-opacity=".9"/></linearGradient>`
    + `<clipPath id="${id}-clip"><rect width="1200" height="630" rx="36"/></clipPath>`
    + `<clipPath id="${id}-round"><circle cx="200" cy="200" r="152"/></clipPath>`
    + `</defs>`;
}

export type ArtInput = {
  slug: string; acronym: string; name: string; variant: ArtVariant; theme?: ArtTheme;
  /** Under the acronym, e.g. "TECSECURE CERTIFIED"; and the full name under it. */
  certified?: string;
  stats?: ArtStat[];
  /** Leave the small text out (the share image sets its own text); the block acronym stays. */
  textless?: boolean;
  /** Turn on the slow turning of the seal (inline on the page only). */
  animate?: boolean;
  /** Takes the place of the picture's address: the share image embeds the file, since it cannot load one. */
  picture?: string;
};

/** The certificate's artwork as SVG markup. */
export function certificateArtSvg(input: ArtInput): string {
  const theme = input.theme ?? ART_THEMES[input.slug] ?? legacyTheme("#3a6fb0");
  const id = `ca-${input.slug.replace(/[^a-z0-9]/gi, "")}-${input.variant}`;
  const picture = PICTURES[theme.emblem];
  const href = picture ? input.picture ?? certificatePicture(theme.emblem) : null;
  // The picture has the certificate's shipped colours; colours changed by staff are laid over it as a tint.
  const shipped = picture && ART_THEMES[picture.art];
  const tinted = Boolean(shipped && (theme.from.toLowerCase() !== shipped.from || theme.to.toLowerCase() !== shipped.to));
  const tint = (shape: string) => tinted ? `<g style="mix-blend-mode:color">${shape}</g>` : "";
  const sealText = `TECSECURE · ${input.acronym} · ${input.name.toUpperCase()} · `;
  if (input.variant === "small") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="${esc(`${input.acronym} — ${input.name}`)}"><g style="isolation:isolate">${defs(id, theme, picture?.edge)}`
      + `<circle cx="200" cy="200" r="196" fill="url(#${id}-panel)"/>`
      + (href
        ? `<image href="${esc(href)}" x="40" y="40" width="320" height="320" clip-path="url(#${id}-round)" preserveAspectRatio="xMidYMid slice"/>`
        : `<circle cx="200" cy="200" r="196" fill="url(#${id}-light)"/><g transform="translate(200 200) scale(.62)">${plainEmblem(theme, id)}</g>`)
      + tint(`<circle cx="200" cy="200" r="196" fill="url(#${id}-tint)"/>`) + `</g>`
      + seal(id, 200, 200, 186, sealText, theme, Boolean(input.animate), false)
      + `<circle cx="200" cy="200" r="195" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/></svg>`;
  }
  const width = 1200, height = 630;
  const acronym = blockText(input.acronym, 84, 236, input.acronym.length > 4 ? 18 : 22, theme.ink, "#000");
  // Each column is as wide as its label needs, so a long word never touches the next one.
  let statX = 84;
  const stats = input.variant === "hero" && input.stats?.length && !input.textless
    ? `<g font-family="Manrope, system-ui, sans-serif">${input.stats.slice(0, 4).map((stat) => { const x = statX; statX += Math.max(110, stat.label.length * 11.6 + 26); return `<g transform="translate(${x} 560)"><text fill="${theme.ink}" fill-opacity=".7" font-size="15" letter-spacing="1.5">${esc(stat.label.toUpperCase())}</text><text y="30" fill="${theme.ink}" font-size="24" font-weight="800">${esc(stat.value)}</text></g>`; }).join("")}</g>`
    : "";
  const labels = input.textless ? "" : `<g font-family="Manrope, system-ui, sans-serif"><text x="86" y="440" fill="${theme.ink}" fill-opacity=".85" font-size="18" font-weight="700" letter-spacing="5">${esc((input.certified ?? "TECSECURE CERTIFIED").toUpperCase())}</text>`
    + `<text x="86" y="478" fill="${theme.ink}" font-size="26" font-weight="700">${esc(input.name)}</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(`${input.acronym} — ${input.name}`)}">${defs(id, theme, picture?.edge)}`
    + `<g clip-path="url(#${id}-clip)" style="isolation:isolate">`
    + `<rect width="${width}" height="${height}" fill="url(#${id}-panel)"/>`
    + (href
      ? `<g mask="url(#${id}-edge)"><image href="${esc(href)}" x="570" y="0" width="630" height="630" preserveAspectRatio="xMidYMid slice"/></g>`
      : `<rect width="${width}" height="${height}" fill="url(#${id}-light)"/><g transform="translate(888 318) scale(.92)">${plainEmblem(theme, id)}</g>`)
    + tint(`<rect width="${width}" height="${height}" fill="url(#${id}-tint)"/>`)
    + (href ? "" : `<rect width="${width}" height="${height}" fill="url(#${id}-vignette)"/>`)
    + `</g>`
    + seal(id, 150, 128, 82, input.textless ? "" : sealText, theme, Boolean(input.animate))
    + acronym.markup + labels + stats
    + `<rect x="1.5" y="1.5" width="${width - 3}" height="${height - 3}" rx="35" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3"/>`
    + `</svg>`;
}

/** The same artwork as a data URI, for the share image (server only). */
export function certificateArtDataUri(input: ArtInput) {
  return `data:image/svg+xml;base64,${Buffer.from(certificateArtSvg(input)).toString("base64")}`;
}
