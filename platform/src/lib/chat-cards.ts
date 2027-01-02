import type { ServiceDrawing } from "@/lib/theme-pictures";
import type { Category } from "@/lib/learning-demo";

/** A message may point at pages of this site; those with a picture are shown as cards. Pure rules, tested alone. */
export type ChatCardPicture =
  | { imageId: string }
  | { src: string }
  | { drawing: ServiceDrawing }
  | { art: { kind: "module" | "path"; slug: string; category: Category } }
  | { icon: "toolbox" | "clipboard" };
export type ChatCard = { path: string; href: string; title: string; note: string; priceMinor: number | null; currency: string | null; from: boolean; picture: ChatCardPicture };
export type ChatCardLink = { path: string; label: string };

export const MAX_CHAT_CARDS = 6;
const SLUG = "[a-z0-9][a-z0-9-]{0,159}";
const CARD_PATH = new RegExp(`^/(?:products|services|news|xizmat|ru/uslugi|learning/(?:modules|paths|labs|exams|certifications))/${SLUG}$`);
const LINK_LINE = /^https:\/\/(?:www\.)?tecsecure\.uz(\/[^\s<>"?#]+)(?:[?#]\S*)?$/;

export const isCardPath = (path: string) => CARD_PATH.test(path);

/**
 * Takes the links that stand on a line of their own out of a message, with the name written on the line above
 * ("Name:" then the address). A link inside a sentence stays where it is.
 */
export function splitChatMessage(body: string): { text: string; cards: ChatCardLink[] } {
  const kept: string[] = [], cards: ChatCardLink[] = [];
  for (const line of body.split("\n")) {
    const found = LINK_LINE.exec(line.trim());
    const path = found?.[1].replace(/\/$/, "") ?? "";
    if (!found || !isCardPath(path) || (cards.length >= MAX_CHAT_CARDS && !cards.some(card => card.path === path))) { kept.push(line); continue; }
    const above = kept[kept.length - 1]?.trim() ?? "";
    const named = above.length > 1 && above.length <= 200 && above.endsWith(":");
    if (named) kept.pop();
    if (!cards.some(card => card.path === path)) cards.push({ path, label: named ? above.slice(0, -1).trim() : "" });
  }
  return { text: kept.join("\n").replace(/\n{3,}/g, "\n\n").trim(), cards };
}
