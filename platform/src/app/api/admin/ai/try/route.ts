import { z } from "zod";
import { isResponse, requireAdminApi } from "@/lib/auth";
import { answerChat } from "@/lib/ai-chat";
import { aiFailure } from "@/lib/ai-errors";
import { loadAiSettings } from "@/lib/ai-server";
import { AI_SENDER, CUSTOMER_SENDER } from "@/lib/conversations";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const bodySchema = z.object({ lines: z.array(z.object({ ai: z.boolean(), body: z.string().trim().min(1).max(3000) })).min(1).max(12), model: z.string().regex(/^[a-z0-9][a-z0-9.\-]{2,60}$/).optional() }).strict();

/** A trial conversation in admin: the same answer a customer would get, with nothing saved or sent. */
export async function POST(request: Request) {
  const actor = await requireAdminApi();
  if (isResponse(actor)) return actor;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.lines[parsed.data.lines.length - 1].ai) return Response.json({ error: "Savolni yozing." }, { status: 400 });
  if (!(await checkRateLimit("admin-ai-try", actor.id, 60, 60 * 60 * 1000))) return Response.json({ error: "Bir soatda 60 tadan ortiq sinab bo‘lmaydi." }, { status: 429 });
  try {
    const settings = await loadAiSettings();
    const answer = await answerChat(parsed.data.lines.map(line => ({ sender: line.ai ? AI_SENDER : CUSTOMER_SENDER, body: line.body })), parsed.data.model ? { ...settings, chatModel: parsed.data.model } : settings, "TEST");
    return Response.json({ ok: true, answer: { reply: answer.reply, handoff: answer.handoff, problem: answer.problem } });
  } catch (error) {
    return aiFailure(error);
  }
}
