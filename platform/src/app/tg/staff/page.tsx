import { TelegramEntry } from "@/components/telegram-app";
import { StaffAppEnter } from "@/components/staff-app-enter";
import { getStaffAppUser } from "@/lib/auth";
import { staffAppPath } from "@/lib/staff-app-links";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Tecsecure · Ish oynasi" }, robots: { index: false, follow: false } };

/**
 * The staff bot's app. Without a staff session it shows the Telegram sign-in, which reloads here. With one it
 * opens the admin panel (the same pages, menu and rights as on the site) at the page a bot button asked for
 * (?open=… or Telegram's start parameter), otherwise at "Today".
 */
export default async function TelegramStaffApp({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await getStaffAppUser();
  if (!actor) return <TelegramEntry app="staff" />;
  const params = await searchParams;
  const asked = typeof params.open === "string" ? params.open : typeof params.tgWebAppStartParam === "string" ? params.tgWebAppStartParam : null;
  return <StaffAppEnter path={asked ? staffAppPath(asked) : null} />;
}
