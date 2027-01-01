import { PracticeHubPage } from "@/components/practice-hub-page";
import { pageMetadata } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  // The same labs list as /learning/labs, which is the address the menu uses.
  path: "/learning/labs",
  title: "Amaliyot: laboratoriyalar, imtihonlar va CTF",
  description: "Terminal laboratoriyalari, imtihonlar va CTF mashqlari orqali kurslarda o‘rganganingizni amalda mustahkamlang."
});

export default function PracticePage() {
  return <PracticeHubPage view="overview" />;
}
