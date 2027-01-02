import { z } from "zod";
import { isResponse, requireAdminApi } from "@/lib/auth";
import { aiFailure } from "@/lib/ai-errors";
import { listGeminiModels } from "@/lib/ai-provider";
import { askAi, loadAiSettings } from "@/lib/ai-server";
import { getAiCredentials } from "@/lib/integration-credentials";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/** A real question to the chosen model, and the models this key may use. */
export async function POST() {
  const actor = await requireAdminApi();
  if (isResponse(actor)) return actor;
  if (!(await checkRateLimit("admin-ai-test", actor.id, 20, 60 * 60 * 1000))) return Response.json({ error: "Bir soatda 20 tadan ortiq sinab bo‘lmaydi." }, { status: 429 });
  const { apiKey } = await getAiCredentials();
  if (!apiKey) return Response.json({ error: "Avval AI kalitini kiriting." }, { status: 400 });
  let models: string[] = [];
  try {
    models = await listGeminiModels(apiKey);
    const answer = await askAi("TEST", await loadAiSettings(), {
      system: 'Reply with one JSON object: {"reply": string}.', user: "O‘zbek tilida bir gap bilan salomlashing va ishlayotganingizni ayting.",
      schema: { type: "object", additionalProperties: false, required: ["reply"], properties: { reply: { type: "string" } } }, check: z.object({ reply: z.string().min(1) })
    });
    return Response.json({ ok: true, reply: answer.reply.slice(0, 300), models });
  } catch (error) {
    const failure = aiFailure(error);
    // A wrong model is fixed by choosing from the list, so the list comes back with the error.
    return Response.json({ ...await failure.json(), models }, { status: failure.status });
  }
}
