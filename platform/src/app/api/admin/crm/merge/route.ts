import { z } from "zod";
import { isResponse, requireAdminApi } from "@/lib/auth";
import { findDuplicates, markPreviewed, mergeAccounts, mergeCheck, mergePreview, previewedRecently } from "@/lib/account-merge";
import { mergeBlockerText } from "@/lib/account-merge-rules";
import { checkRateLimit } from "@/lib/rate-limit";
import { notifySecurityChange, requireReauth } from "@/lib/reauth";

export const runtime = "nodejs";
const merge = z.object({ keepId: z.string().min(1).max(64), dropId: z.string().min(1).max(64) });

/** Likely duplicates of a customer, each with what would stop a merge now. Founders and admins only. */
export async function GET(request: Request) {
  const admin = await requireAdminApi();
  if (isResponse(admin)) return admin;
  const params = new URL(request.url).searchParams;
  // Dry run of one merge (rolled back): what would move, money and TEC. Shown before the merge button works.
  if (params.get("preview")) {
    const keepId = params.get("keepId") ?? "", dropId = params.get("dropId") ?? "";
    if (!keepId || !dropId || keepId.length > 64 || dropId.length > 64) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
    if (!(await checkRateLimit("admin-merge-preview", admin.id, 60, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
    const preview = await mergePreview(keepId, dropId);
    if (preview.ok) await markPreviewed(keepId, dropId);
    return Response.json(preview.ok ? { summary: preview.summary } : { blockers: "blockers" in preview ? preview.blockers : [] }, { headers: { "Cache-Control": "no-store" } });
  }
  const customerId = params.get("customerId") ?? "";
  if (!customerId || customerId.length > 64) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const duplicates = await findDuplicates(customerId);
  const withBlockers = await Promise.all(duplicates.map(async item => ({ ...item, blockers: await mergeCheck(customerId, item.id) })));
  return Response.json({ duplicates: withBlockers }, { headers: { "Cache-Control": "no-store" } });
}

/** Merges dropId into keepId after the admin's own re-check; refused with the reason when something is open. */
export async function POST(request: Request) {
  const admin = await requireAdminApi();
  if (isResponse(admin)) return admin;
  if (!(await checkRateLimit("admin-merge", admin.id, 20, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  const parsed = merge.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  if (!(await previewedRecently(parsed.data.keepId, parsed.data.dropId))) return Response.json({ error: "Avval birlashtirishni oldindan ko‘ring.", code: "PREVIEW_REQUIRED" }, { status: 409 });
  const confirmed = await requireReauth(admin, "MERGE");
  if (confirmed instanceof Response) return confirmed;
  const result = await mergeAccounts(parsed.data.keepId, parsed.data.dropId, admin.id, "admin");
  if (!result.ok) {
    if ("blockers" in result) return Response.json({ error: mergeBlockerText.uz[result.blockers[0]], code: "MERGE_BLOCKED", blockers: result.blockers }, { status: 409 });
    return Response.json({ error: "Hozir birlashtirib bo‘lmadi. Qayta urinib ko‘ring." }, { status: 409 });
  }
  await notifySecurityChange(parsed.data.keepId, "Ikki hisobingiz xodim tomonidan bitta hisobga birlashtirildi.");
  return Response.json({ ok: true, summary: result.summary });
}
