import { LearningCatalog } from "@/components/learning-catalog";
import { PracticeHubPage } from "@/components/practice-hub-page";
import { LabsFilter } from "@/components/labs-filter";
import { redirect } from "next/navigation";
import { labsView } from "@/lib/labs-view";
import { getVulNyxMachineCatalog } from "@/lib/vulnyx-catalog";
import { pageMetadata } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  path: "/learning/labs",
  title: "Laboratoriyalar va CTF",
  description: "Kurslarga bog‘langan terminal laboratoriyalari va CTF mashinalari bir joyda."
});

/** Labs and CTF in one section, chosen with a filter under the title; the old "practice" view goes to labs. */
export default async function LearningLabsPage({ searchParams }: { searchParams?: Promise<{ tur?: string | string[]; module?: string | string[] }> }) {
  const params = await searchParams;
  const raw = Array.isArray(params?.tur) ? params?.tur[0] : params?.tur;
  if (raw === "practice") redirect("/learning/labs");
  const view = labsView(raw);
  const moduleValue = params?.module;
  const moduleSlug = Array.isArray(moduleValue) ? moduleValue[0] : moduleValue;
  const filter = <LabsFilter current={view} />;
  return view === "ctf"
    ? <LearningCatalog section="ctf" filter={filter} vulnyx={await getVulNyxMachineCatalog()} />
    : <PracticeHubPage view="labs" moduleSlug={moduleSlug} filter={filter} />;
}
