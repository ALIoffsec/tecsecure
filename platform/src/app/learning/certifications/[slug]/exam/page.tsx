import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPreviewMode } from "@/lib/preview-mode";
import { requirementProgress, roleExamOpen, roleSoloPrice } from "@/lib/role-certifications";
import { loadRoleCertification } from "@/lib/role-certifications-server";
import { RoleExamPanel } from "@/components/role-exam-panel";
import { PreviewModeNotice } from "@/components/preview-mode-notice";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Amaliy imtihon | Tecsecure" }, robots: { index: false, follow: false } };

/** The learner's own practical exam for one certificate: start it, hand in the report, see the grade. */
export default async function RoleExamPage({ params }: { params: Promise<{ slug: string }> }) {
  if (isPreviewMode) return <PreviewModeNotice />;
  const { slug } = await params;
  const user = await requireUser(`/learning/certifications/${encodeURIComponent(slug)}/exam`);
  const cert = await loadRoleCertification(slug);
  if (!cert) notFound();
  const [modules, labs, attempts, account, certificate] = await Promise.all([
    prisma.learningModuleCompletion.findMany({ where: { userId: user.id, moduleSlug: { in: cert.requiredModules } }, select: { moduleSlug: true } }),
    prisma.learningLabCompletion.findMany({ where: { userId: user.id, labSlug: { in: cert.requiredLabs } }, select: { labSlug: true } }),
    prisma.learningRoleExamAttempt.findMany({ where: { userId: user.id, certSlug: cert.slug }, orderBy: { attempt: "asc" }, select: { id: true, attempt: true, startedAt: true, deadlineAt: true, submittedAt: true, decision: true, feedback: true } }).catch(() => []),
    prisma.user.findUnique({ where: { id: user.id }, select: { rewardPoints: true } }),
    prisma.learningCertificate.findUnique({ where: { userId_examSlug: { userId: user.id, examSlug: cert.slug } }, select: { code: true } })
  ]);
  const progress = requirementProgress(cert, new Set(modules.map(item => item.moduleSlug)), new Set(labs.map(item => item.labSlug)));
  const nextModule = cert.requiredModules.find(item => !modules.some(row => row.moduleSlug === item));
  const nextLab = cert.requiredLabs.find(item => !labs.some(row => row.labSlug === item));
  return <div className="container page-shell">
    <RoleExamPanel
      cert={{ slug: cert.slug, acronym: cert.acronym, title: cert.title, days: cert.exam.days, deliverable: cert.exam.deliverable, attempts: cert.attempts, priceTec: cert.priceTec, soloPriceTec: roleSoloPrice(cert), open: roleExamOpen(cert) }}
      ready={progress.ready}
      studyHref={nextModule ? `/learning/${nextModule}` : nextLab ? `/learning/labs/${nextLab}` : "/learning"}
      tec={account?.rewardPoints ?? 0}
      certificateCode={certificate?.code ?? null}
      attempts={attempts.map(item => ({ ...item, startedAt: item.startedAt.toISOString(), deadlineAt: item.deadlineAt.toISOString(), submittedAt: item.submittedAt?.toISOString() ?? null }))}
    />
  </div>;
}
