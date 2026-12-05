import { requireAdminPage } from "@/lib/auth";
import { settingsState } from "@/lib/settings-data";
import { SecuritySettings } from "@/components/cabinet/settings-views";
import { PushSettings } from "@/components/cabinet/push-settings";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Hisobim | Tecsecure" }, robots: { index: false, follow: false } };

/**
 * A staff member's own sign-in and security (password, two-step sign-in, linked OAuth logins, other devices).
 * Staff now stay in the admin panel, so this lives here instead of the customer cabinet.
 */
export default async function AdminAccountPage() {
  const actor = await requireAdminPage();
  return <div className="admin-account"><SecuritySettings state={await settingsState(actor.id)} oauthReturn="/admin/account" /><PushSettings /></div>;
}
