import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { isPreviewMode } from "@/lib/preview-mode";
import { prisma } from "@/lib/prisma";
import { PreviewModeNotice } from "@/components/preview-mode-notice";
import { CertificatesView } from "@/components/cabinet/certificates-view";
import { getPublishedLearningDocuments } from "@/lib/learning-content";
import { getProfilePractice } from "@/lib/learning-profile-server";
import { ROLE_CERTIFICATIONS, getRoleCertification, recommendCertifications, type RoleCertSlug } from "@/lib/role-certifications";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Sertifikatlarim | Tecsecure" }, robots: { index: false, follow: false } };

/** Which skill on the radar each certificate leans on, to order suggestions when progress is equal. */
const skillOf: Record<RoleCertSlug, string> = { tcna: "net", tcsa: "soc", tcpt: "sec", tcsd: "iot" };

export default async function CabinetCertificatesPage() {
  if (isPreviewMode) return <PreviewModeNotice />;
  const user = await requireUser("/portal/certificates");
  const [certificates, modules, labs, practice, exams] = await Promise.all([
    prisma.learningCertificate.findMany({ where: { userId: user.id }, orderBy: { issuedAt: "desc" }, select: { code: true, examSlug: true, issuedAt: true } }),
    prisma.learningModuleCompletion.findMany({ where: { userId: user.id }, select: { moduleSlug: true } }),
    prisma.learningLabCompletion.findMany({ where: { userId: user.id }, select: { labSlug: true } }),
    getProfilePractice(user.id),
    getPublishedLearningDocuments("exam")
  ]);
  const earned = certificates.map(item => {
    const role = getRoleCertification(item.examSlug);
    const exam = exams.find(entry => entry.slug === item.examSlug);
    return role
      ? { code: item.code, slug: role.slug, acronym: role.acronym, title: role.title.uz, accent: "#3aa9ff", issuedAt: item.issuedAt.toISOString(), legacy: false }
      : { code: item.code, slug: item.examSlug, acronym: exam?.acronym ?? "TEC", title: exam?.credential ?? item.examSlug, accent: exam?.accent ?? "#3aa9ff", issuedAt: item.issuedAt.toISOString(), legacy: true };
  });
  const skills = Object.fromEntries(practice.profile.skills.map(skill => [skill.key, skill.score]));
  const suggestions = recommendCertifications(
    new Set(certificates.map(item => item.examSlug).filter(slug => ROLE_CERTIFICATIONS.some(cert => cert.slug === slug))),
    new Set(modules.map(item => item.moduleSlug)),
    new Set(labs.map(item => item.labSlug)),
    Object.fromEntries(ROLE_CERTIFICATIONS.map(cert => [cert.slug, skills[skillOf[cert.slug]] ?? 0])) as Partial<Record<RoleCertSlug, number>>
  ).map(({ cert, progress }) => ({
    slug: cert.slug, acronym: cert.acronym, title: cert.title, role: cert.role, proves: cert.proves[0],
    modules: progress.modules, modulesTotal: progress.modulesTotal, labs: progress.labs, labsTotal: progress.labsTotal, ready: progress.ready
  }));
  return <CertificatesView earned={earned} suggestions={suggestions} />;
}
