import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { clientIp } from "@/lib/client-ip";
import { markPreviewed, mergeAccounts, mergeCheck, mergePreview, offerByTicket, offerForKeep, previewedRecently, spendOffer } from "@/lib/account-merge";
import { mergeBlockerText } from "@/lib/account-merge-rules";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { notifySecurityChange, requireReauth } from "@/lib/reauth";
import { beginSignIn } from "@/lib/two-factor";
import { escapeTelegramHtml, notifyStaffEvent } from "@/lib/telegram";

export const runtime = "nodejs";
const tooMany = () => Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
const schema = z.object({ ticket: z.string().min(20).max(100).optional(), decline: z.boolean().optional(), preview: z.boolean().optional() });

/** The open merge offer for the signed-in account (settings show it), with whatever still stops it. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ offer: null }, { headers: { "Cache-Control": "no-store" } });
  const offer = await offerForKeep(user.id);
  if (!offer) return Response.json({ offer: null }, { headers: { "Cache-Control": "no-store" } });
  const other = await prisma.user.findUnique({ where: { id: offer.dropId }, select: { name: true, createdAt: true } });
  return Response.json({ offer: { via: offer.via, otherName: other?.name ?? "", otherSince: other?.createdAt ?? null, blockers: await mergeCheck(offer.keepId, offer.dropId) } }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * Accepts (or declines) a merge offer. An offer exists only after the person proved, in this flow, a sign-in
 * method of the second account (its number, its Telegram chat or its OAuth login).
 * - Signed in (settings): the account that stays is the signed-in one; the usual re-check is asked first.
 * - Signing in (the code step met two accounts): the ticket from that step; afterwards the person is signed
 *   in to the account that stays. Declining signs in to that account without merging.
 */
export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!(await checkRateLimit("account-merge-ip", ip, 20, 60 * 60 * 1000))) return tooMany();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const user = await getCurrentUser();
  const offer = parsed.data.ticket ? await offerByTicket(parsed.data.ticket) : user ? await offerForKeep(user.id) : null;
  if (!offer) return Response.json({ error: "Taklif muddati tugagan. Qaytadan urinib ko‘ring.", code: "OFFER_EXPIRED" }, { status: 410 });
  // A ticket from the sign-in step works without a session; any other offer only for its own signed-in account.
  if (user ? user.id !== offer.keepId : offer.via !== "signin") return Response.json({ error: "Ruxsat yo‘q." }, { status: 403 });

  // Dry run (rolled back): exactly what the merge would move now. The merge button works only after it.
  if (parsed.data.preview) {
    if (!(await checkRateLimit("account-merge-preview", user?.id ?? ip, 30, 60 * 60 * 1000))) return tooMany();
    const preview = await mergePreview(offer.keepId, offer.dropId);
    if (preview.ok) await markPreviewed(offer.keepId, offer.dropId);
    return Response.json(preview.ok ? { summary: preview.summary } : { blockers: "blockers" in preview ? preview.blockers : [] });
  }

  if (parsed.data.decline) {
    if (!(await spendOffer(offer.id))) return Response.json({ error: "Taklif muddati tugagan. Qaytadan urinib ko‘ring.", code: "OFFER_EXPIRED" }, { status: 410 });
    if (user) return Response.json({ ok: true });
    const started = await beginSignIn(offer.keepId);
    return Response.json("twoFactor" in started ? { twoFactor: started.twoFactor } : { ok: true });
  }

  if (user) {
    if (!(await checkRateLimit("account-merge-user", user.id, 5, 60 * 60 * 1000))) return tooMany();
    const confirmed = await requireReauth(user, "MERGE");
    if (confirmed instanceof Response) return confirmed;
  }
  if (!(await previewedRecently(offer.keepId, offer.dropId))) return Response.json({ error: "Avval birlashtirishni oldindan ko‘ring.", code: "PREVIEW_REQUIRED" }, { status: 409 });
  const blockers = await mergeCheck(offer.keepId, offer.dropId);
  if (blockers.length) return Response.json({ error: mergeBlockerText.uz[blockers[0]], code: "MERGE_BLOCKED", blockers }, { status: 409 });
  if (!(await spendOffer(offer.id))) return Response.json({ error: "Taklif muddati tugagan. Qaytadan urinib ko‘ring.", code: "OFFER_EXPIRED" }, { status: 410 });
  const result = await mergeAccounts(offer.keepId, offer.dropId, user?.id ?? offer.keepId, offer.via);
  if (!result.ok) {
    if ("blockers" in result) return Response.json({ error: mergeBlockerText.uz[result.blockers[0]], code: "MERGE_BLOCKED", blockers: result.blockers }, { status: 409 });
    return Response.json({ error: "Hozir birlashtirib bo‘lmadi. Qayta urinib ko‘ring." }, { status: 409 });
  }
  await notifySecurityChange(offer.keepId, "Ikki hisobingiz bitta hisobga birlashtirildi.");
  await notifyStaffEvent(`<b>🔗 Mijoz ikki hisobini birlashtirdi</b>
${escapeTelegramHtml(result.summary.keep.name)} ← ${escapeTelegramHtml(result.summary.drop.name)}`, `u_${offer.keepId}`);
  if (user) return Response.json({ ok: true, merged: true });
  const started = await beginSignIn(offer.keepId);
  return Response.json("twoFactor" in started ? { twoFactor: started.twoFactor, merged: true } : { ok: true, merged: true });
}
