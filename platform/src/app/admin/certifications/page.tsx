import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { getPublishedLearningDocuments } from "@/lib/learning-content";
import { loadRoleCertifications } from "@/lib/role-certifications-server";
import { AdminCertifications } from "@/components/admin-certifications";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Sertifikatlar | Tecsecure" }, robots: { index: false, follow: false } };

/** Site and content → Certificates: content staff edit every part of the role certificates. */
export default async function AdminCertificationsPage() {
  const actor = await requireAdminPage();
  if (actor.role === "STAFF" && !actor.permissions.includes("CONTENT")) redirect("/admin");
  const [certs, labs] = await Promise.all([loadRoleCertifications(), getPublishedLearningDocuments("lab")]);
  return <AdminCertifications certs={certs} labs={labs.map(lab => ({ slug: lab.slug, title: lab.title }))} />;
}
