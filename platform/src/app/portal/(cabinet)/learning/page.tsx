import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { isPreviewMode } from "@/lib/preview-mode";
import { PreviewModeNotice } from "@/components/preview-mode-notice";
import { MyLearning } from "@/components/my-learning";
import { myLearningData } from "@/lib/learning-profile-server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Mening o‘qishim | Tecsecure" }, robots: { index: false, follow: false } };

/** "My learning" lives in the profile: level, skills, modules, paths, labs and XP by week. */
export default async function CabinetLearningPage() {
  if (isPreviewMode) return <PreviewModeNotice />;
  const user = await requireUser("/portal/learning");
  return <MyLearning data={await myLearningData(user.id)} />;
}
