import { getYandexMapsCredentials } from "@/lib/integration-credentials";
import { mapFrameHtml } from "@/lib/map-frame";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The delivery map's own page (see lib/map-frame); next.config gives it Yandex's script hosts. */
export async function GET() {
  const headers = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
  try {
    const { apiKey } = await getYandexMapsCredentials();
    return new Response(mapFrameHtml(apiKey), { headers });
  } catch (error) {
    console.error("Map frame configuration read failed", error instanceof Error ? error.name : "UnknownError");
    return new Response("", { status: 500, headers });
  }
}
