import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminRoleExams } from "@/components/admin-role-exams";
import { getRoleCertification } from "@/lib/role-certifications";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Amaliy imtihonlar | Tecsecure" }, robots: { index: false, follow: false } };

/** Handed-in practical exam reports that wait for a staff grade. */
export default async function AdminRoleExamsPage() {
  await requireAdminPage();
  const attempts = await prisma.learningRoleExamAttempt.findMany({
    where: { submittedAt: { not: null }, decision: null },
    orderBy: { submittedAt: "asc" },
    take: 200,
    select: { id: true, certSlug: true, attempt: true, submittedAt: true, deadlineAt: true, reportMediaId: true, user: { select: { name: true } } }
  });
  return <AdminRoleExams rows={attempts.map(item => ({
    id: item.id, learner: item.user.name, cert: getRoleCertification(item.certSlug)?.acronym ?? item.certSlug, attempt: item.attempt,
    submittedAt: item.submittedAt!.toISOString(), deadlineAt: item.deadlineAt.toISOString(), reportMediaId: item.reportMediaId
  }))} />;
}
