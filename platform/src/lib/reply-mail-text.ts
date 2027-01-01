/**
 * The e-mail a customer gets when staff answer them. Pure, so it is tested alone.
 * The words of the reply go only to an address its owner has confirmed: a mistyped address may belong to a
 * stranger, who then learns nothing but that a reply exists.
 */
export type ReplyMailAccount = { email: string; emailVerifiedAt: Date | null; active: boolean; deletedAt: Date | null };

export function replyMail(account: ReplyMailAccount, reference: string, body: string): { subject: string; text: string } | null {
  if (!account.active || account.deletedAt || account.email.toLowerCase().endsWith(".invalid")) return null;
  const subject = `Tecsecure: yangi javob (${reference})`;
  const ending = "Javob yozish uchun saytdagi suhbatni oching. Bu xatga yozilgan javob suhbatga tushmaydi.";
  if (!account.emailVerifiedAt) return { subject, text: `Assalomu alaykum!\nMurojaatingizga yangi javob keldi. Uni saytda, profilingizda o‘qing.\n${ending}` };
  return { subject, text: `Assalomu alaykum! Murojaatingizga javob keldi:\n${body}\n${ending}` };
}
