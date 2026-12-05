import { getCurrentUser } from "@/lib/auth";
import { promoStatusFor } from "@/lib/promo";
import { isPreviewMode } from "@/lib/preview-mode";

export const runtime = "nodejs";

/** The first-purchase offer for this visitor: the code and terms, and whether they can still use it. */
export async function GET() {
  if (isPreviewMode) return Response.json({ enabled: false }, { headers: { "Cache-Control": "no-store" } });
  const user = await getCurrentUser();
  const status = await promoStatusFor(user?.role === "CUSTOMER" ? user.id : null);
  // Staff never see the offer as something they could use.
  const visible = status.enabled && (user ? user.role === "CUSTOMER" && status.eligible === true : true);
  return Response.json({ ...status, visible, signedIn: Boolean(user) }, { headers: { "Cache-Control": "no-store" } });
}
