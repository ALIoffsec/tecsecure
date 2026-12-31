import { redirect } from "next/navigation";

/** Products and services share one cart now; old links and bookmarks still lead to it. */
export default function ServiceCartPage() {
  redirect("/cart");
}
