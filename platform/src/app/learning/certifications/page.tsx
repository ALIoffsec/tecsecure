import { LearningCatalog } from "@/components/learning-catalog";
import { RoleCertificationsGrid } from "@/components/role-certification-view";
import { loadRoleCertifications } from "@/lib/role-certifications-server";
import { getPublishedLearningDocuments } from "@/lib/learning-content";
import { pageMetadata } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  path: "/learning/certifications",
  title: "Sertifikatlar va imtihonlar",
  description: "Tarmoq, Linux va kiberxavfsizlik bo‘yicha imtihonlar va ulardan olinadigan sertifikatlar."
});

/** The four role certificates first, then the older test exams, now preparation "skill badges". Personal certificates live in the profile. */
export default async function LearningCertificationsPage() {
  const [exams, certs] = await Promise.all([getPublishedLearningDocuments("exam"), loadRoleCertifications()]);
  return <>
    <div className="container"><RoleCertificationsGrid certs={certs} /></div>
    <LearningCatalog
      exams={exams.map((exam) => ({ slug: exam.slug, title: exam.title, summary: exam.summary, minutes: exam.minutes, passPercent: exam.passPercent, questionCount: exam.questions.length, topics: exam.topics }))}
      section="exams"
    />
  </>;
}
