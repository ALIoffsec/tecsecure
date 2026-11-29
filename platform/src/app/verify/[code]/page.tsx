import { CertificateNotFound, CertificateView } from "@/components/static-pages";
import type { Metadata } from "next";
import { getLearningExam } from "@/lib/learning-content";
import { prisma } from "@/lib/prisma";
import { isPreviewMode } from "@/lib/preview-mode";
import { certificateArtName } from "@/lib/role-certifications";
import { loadRoleCertification } from "@/lib/role-certifications-server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sertifikatni tekshirish", robots: { index: false } };

export default async function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const certificate = isPreviewMode || !/^TEC-[A-Z0-9]{6}-[A-Z0-9]{6}$/.test(code)
    ? null
    : await prisma.learningCertificate.findUnique({ where: { code }, select: { code: true, examSlug: true, scorePercent: true, issuedAt: true, holderName: true, titleSnapshot: true, acronymSnapshot: true, user: { select: { name: true } } } });
  if (!certificate) return <CertificateNotFound />;
  // A role certificate, or one from the older test exams (still valid, marked as the previous programme).
  const role = await loadRoleCertification(certificate.examSlug);
  const exam = role ? undefined : await getLearningExam(certificate.examSlug);
  const accent = exam?.accent ?? "#3aa9ff";
  return <CertificateView name={certificate.holderName ?? certificate.user.name} title={certificate.titleSnapshot ?? role?.title.en ?? exam?.credential ?? certificate.examSlug} acronym={certificate.acronymSnapshot ?? role?.acronym ?? exam?.acronym ?? "TEC"} artName={role ? certificateArtName(role) : undefined} theme={role?.art} accent={accent} score={certificate.scorePercent} issuedAt={certificate.issuedAt} code={certificate.code} slug={role?.slug ?? certificate.examSlug} legacy={!role} />;
}
