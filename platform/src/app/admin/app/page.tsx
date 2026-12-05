import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * The old phone-sized staff desk. The staff Mini App now opens the admin panel itself (same menu, pages and
 * rights, with Telegram's bottom tabs), so this address leads to "Today".
 */
export default function StaffAppPage() {
  redirect("/admin/crm");
}
