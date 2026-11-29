import { LearningHome } from "@/components/learning-home";
import { getCurrentUser } from "@/lib/auth";
import { learningResumeLine } from "@/lib/learning-profile-server";
import { getPublishedLearningDocuments } from "@/lib/learning-content";
import { prisma } from "@/lib/prisma";
import { isPreviewMode } from "@/lib/preview-mode";
import { loadRoleCertifications } from "@/lib/role-certifications-server";
import { pageMetadata } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  path: "/learning",
  title: "IT va kiberxavfsizlik kurslari — amaliy ta’lim",
  description: "Linux, tarmoq va kiberxavfsizlik bo‘yicha amaliy kurslar: darslar, laboratoriyalar, imtihonlar va CTF mashqlari. O‘zbek tilida, o‘z tezligingizda."
});

/**
 * The learning home. "Most finished" is counted from real completions; with too few of them the list
 * is the catalogue's own order under the plain title "Modules" (no invented popularity).
 */
export default async function LearningPage() {
  const [user, finished, modules, certs] = await Promise.all([
    getCurrentUser(),
    isPreviewMode ? Promise.resolve([]) : prisma.learningModuleCompletion.groupBy({ by: ["moduleSlug"], _count: { moduleSlug: true }, orderBy: { _count: { moduleSlug: "desc" } }, take: 12 }),
    getPublishedLearningDocuments("module"),
    loadRoleCertifications()
  ]);
  const resume = user && user.role === "CUSTOMER" ? await learningResumeLine(user.id) : null;
  const ranked = finished.map(item => item.moduleSlug).filter(slug => modules.some(module => module.slug === slug));
  const popularFromData = ranked.length >= 3;
  const popular = popularFromData ? ranked : modules.map(module => module.slug);
  return <LearningHome resume={resume} popular={popular} popularFromData={popularFromData} certs={certs} />;
}
