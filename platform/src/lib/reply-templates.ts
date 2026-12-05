import { z } from "zod";

/** Quick replies staff pick in the inbox (admin and staff Mini App). Stored as one SiteSetting; admins edit them. */
export const REPLY_TEMPLATES_KEY = "staffReplyTemplates";
export const replyTemplatesSchema = z.array(z.object({ title: z.string().trim().min(1).max(60), body: z.string().trim().min(1).max(1000) })).max(30);
export type ReplyTemplate = z.infer<typeof replyTemplatesSchema>[number];

export function parseReplyTemplates(raw: string | null | undefined): ReplyTemplate[] {
  if (!raw) return [];
  try {
    const parsed = replyTemplatesSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
