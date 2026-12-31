import { safeNextPath } from "@/lib/safe-next";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { tecStorePath } from "@/lib/tec-pricing";
import { StoreView } from "@/components/store-view";
import { PreviewModeNotice } from "@/components/preview-mode-notice";
import { isPreviewMode } from "@/lib/preview-mode";
import { getPublishedLearningDocuments } from "@/lib/learning-content";

export const dynamic = "force-dynamic";

/** `need` and `next` come from a page where TEC ran short: the price to cover and where to return. */
export default async function StorePage({ searchParams }: { searchParams: Promise<{ need?: string | string[]; next?: string | string[] }> }) {
  if (isPreviewMode) return <div className="container page-shell"><PreviewModeNotice /></div>;
  const query = await searchParams;
  const next = safeNextPath(query.next);
  const asked = Number(query.need);
  const need = Number.isInteger(asked) && asked > 0 && asked <= 1_000_000 ? asked : null;
  const user = await requireUser(need && next ? tecStorePath(need, next) : "/store");
  const [account, modules] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { walletBalanceMinor: true, rewardPoints: true } }),
    getPublishedLearningDocuments("module")
  ]);
  return <StoreView walletBalanceMinor={account?.walletBalanceMinor ?? 0} tecBalance={account?.rewardPoints ?? 0} need={need} next={next} moduleCount={modules.length} />;
}
