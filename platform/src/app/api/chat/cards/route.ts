import { isCardPath, MAX_CHAT_CARDS } from "@/lib/chat-cards";
import { chatCard } from "@/lib/chat-cards-server";
import { isPreviewMode } from "@/lib/preview-mode";

export const runtime = "nodejs";

/** GET ?path=/products/…&path=…&locale=uz: the picture, name and price of pages a chat message points at. Public facts only. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const asked = query.get("locale");
  const locale = asked === "ru" || asked === "en" ? asked : "uz";
  const paths = [...new Set(query.getAll("path"))].filter(isCardPath).slice(0, MAX_CHAT_CARDS);
  const cards = isPreviewMode ? [] : await Promise.all(paths.map(path => chatCard(path, locale).catch(error => {
    console.error("Chat card failed", error instanceof Error ? error.message : "UnknownError");
    return null;
  })));
  return Response.json({ cards: cards.filter(card => card !== null) }, { headers: { "Cache-Control": "public, max-age=300" } });
}
