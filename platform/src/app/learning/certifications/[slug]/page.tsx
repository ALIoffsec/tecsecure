import { notFound } from "next/navigation";
import { RoleCertificationView } from "@/components/role-certification-view";
import { getCurrentUser } from "@/lib/auth";
import { getPublishedLearningDocuments } from "@/lib/learning-content";
import { prisma } from "@/lib/prisma";
import { loadRoleCertification } from "@/lib/role-certifications-server";
import { pageMetadata } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const cert = await loadRoleCertification((await params).slug);
  if (!cert) return {};
  return pageMetadata({ path: `/learning/certifications/${cert.slug}`, title: `${cert.acronym} — ${cert.title.uz}`, description: `${cert.role.uz}: ${cert.proves.map(item => item.uz).join(", ")}.` });
}

/** A role certificate's own page, with the signed-in learner's progress on each requirement. */
export default async function RoleCertificationPage({ params }: { params: Promise<{ slug: string }> }) {
  const cert = await loadRoleCertification((await params).slug);
  if (!cert) notFound();
  const [user, modules, labs] = await Promise.all([getCurrentUser(), getPublishedLearningDocuments("module"), getPublishedLearningDocuments("lab")]);
  const [modulesDone, labsDone] = user
    ? await Promise.all([
      prisma.learningModuleCompletion.findMany({ where: { userId: user.id, moduleSlug: { in: cert.requiredModules } }, select: { moduleSlug: true } }),
      prisma.learningLabCompletion.findMany({ where: { userId: user.id, labSlug: { in: cert.requiredLabs } }, select: { labSlug: true } })
    ])
    : [[], []];
  const doneModules = new Set(modulesDone.map(item => item.moduleSlug));
  const doneLabs = new Set(labsDone.map(item => item.labSlug));
  return <div className="container page-shell">
    <RoleCertificationView cert={cert} signedIn={Boolean(user)}
      modules={cert.requiredModules.map(slug => ({ slug, title: modules.find(item => item.slug === slug)?.title ?? slug, done: doneModules.has(slug) }))}
      labs={cert.requiredLabs.map(slug => ({ slug, title: labs.find(item => item.slug === slug)?.title ?? slug, done: doneLabs.has(slug) }))} />
  </div>;
}
