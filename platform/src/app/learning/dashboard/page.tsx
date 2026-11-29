import { permanentRedirect } from "next/navigation";

/** The personal learning dashboard is now "My learning" in the profile. */
export default function LearningDashboardPage() {
  permanentRedirect("/portal/learning");
}
