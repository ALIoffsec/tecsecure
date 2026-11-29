import { LearningCatalog } from "@/components/learning-catalog";
import { LearningMeRow } from "@/components/learning-me-row";
import { getCurrentUser } from "@/lib/auth";
import { learningResumeLine } from "@/lib/learning-profile-server";
import { pageMetadata } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  path: "/learning",
  title: "IT va kiberxavfsizlik kurslari — amaliy ta’lim",
  description: "Linux, tarmoq va kiberxavfsizlik bo‘yicha amaliy kurslar: darslar, laboratoriyalar, imtihonlar va CTF mashqlari. O‘zbek tilida, o‘z tezligingizda."
});

/**
 * The learning section's home for everyone: the four sections. A signed-in learner also gets one small
 * row to continue and a link to "My learning" in the profile (the personal dashboard lives there).
 */
export default async function LearningPage() {
  const user = await getCurrentUser();
  const me = user && user.role === "CUSTOMER" ? { resume: await learningResumeLine(user.id) } : null;
  return <>
    {me && <div className="container learn-me-wrap"><LearningMeRow resume={me.resume} /></div>}
    <LearningCatalog section="overview" />
  </>;
}
