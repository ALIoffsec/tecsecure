/**
 * The home page's look, chosen in admin → Site appearance. "classic" is the original page, untouched; the
 * others keep the same content and give the home page its own three colours (60 % background, 30 % cards,
 * 10 % buttons) and its own style. Every other page stays as it is.
 */
export const HOME_LOOK_KEY = "homeLook";
export const homeLooks = ["classic", "emerald", "graphite"] as const;
export type HomeLook = (typeof homeLooks)[number];
export type NewHomeLook = Exclude<HomeLook, "classic">;

export function isHomeLook(value: unknown): value is HomeLook {
  return homeLooks.some((look) => look === value);
}

/** What to show: a valid ?look= from the address (a preview, nothing is saved), else the saved look, else the original. */
export function resolveHomeLook(saved: string | null | undefined, preview?: string | string[]): HomeLook {
  const asked = Array.isArray(preview) ? preview[0] : preview;
  if (isHomeLook(asked)) return asked;
  return isHomeLook(saved) ? saved : "classic";
}

/** The three colours of each look in 60-30-10 order; home-look.css uses the same values. */
export const homeLookColors: Record<NewHomeLook, readonly [string, string, string]> = {
  emerald: ["#04341f", "#F8F3EA", "#FD6816"],
  graphite: ["#20232A", "#FFFFFF", "#FF2D55"]
};

/** One extra font per look, loaded after the page has painted. */
export const homeLookFonts: Record<NewHomeLook, string> = {
  emerald: "https://fonts.googleapis.com/css2?family=Nunito:wght@500;600;700;800;900&display=swap",
  graphite: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap"
};
