import { after } from "next/server";
import { MailSendError, mailConfigured, sendMail } from "./mailer";
import { prisma } from "./prisma";
import { replyMail } from "./reply-mail-text";
import { siteOrigin } from "./site-origin";

async function send(customerId: string, reference: string, body: string): Promise<void> {
  try {
    if (!(await mailConfigured())) return;
    const account = await prisma.user.findUnique({ where: { id: customerId }, select: { email: true, emailVerifiedAt: true, active: true, deletedAt: true } });
    const mail = account && replyMail(account, reference, body);
    if (!account || !mail) return;
    await sendMail(account.email, mail.subject, mail.text, undefined, { label: "Suhbatni ochish", url: `${siteOrigin()}/portal/messages` });
  } catch (error) {
    console.error("Reply e-mail was not sent", reference, error instanceof MailSendError ? error.detail : error instanceof Error ? error.message : "UnknownError");
  }
}

/** E-mails a saved staff reply to the customer after this request, so a slow mailbox never holds staff up. */
export function mailReply(customerId: string, reference: string, body: string): void {
  const run = () => send(customerId, reference, body);
  try { after(run); } catch { void run(); }
}
