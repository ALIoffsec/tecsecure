import { prisma } from "@/lib/prisma";
import { defaultContact, primaryPhone } from "@/lib/site-contact";

/** The main phone and Telegram saved in admin, with the defaults when empty. */
export async function siteContact(): Promise<{ phone: string; telegram: string }> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: ["phone", "telegram"] } }, select: { key: true, value: true } }).catch(() => []);
  const value = (key: string) => rows.find(row => row.key === key)?.value?.trim() ?? "";
  return { phone: primaryPhone(value("phone")), telegram: (value("telegram") || defaultContact.telegram).replace(/^@/, "") };
}
