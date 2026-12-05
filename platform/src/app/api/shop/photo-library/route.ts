import { noStore, requireSellingShop } from "@/lib/shop-products-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { searchLibrary } from "@/lib/shop-photo-library";

export const runtime = "nodejs";

/**
 * The site's public product photos for a seller's listing (Tecsecure catalogue and approved shop products),
 * found by name, model or brand; photos matching the name being typed come first. Selling shops only.
 */
export async function GET(request: Request) {
  const seller = await requireSellingShop();
  if (seller instanceof Response) return seller;
  if (!(await checkRateLimit("shop-photo-library", seller.user.id, 120, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  const params = new URL(request.url).searchParams;
  const photos = await searchLibrary(params.get("q") ?? "", (params.get("name") ?? "").slice(0, 120));
  return Response.json({ photos }, { headers: noStore });
}
