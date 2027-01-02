import { isResponse, requireAdminApi } from "@/lib/auth";
import { aiFailure } from "@/lib/ai-errors";
import { prepareNextProduct } from "@/lib/ai-content";

export const runtime = "nodejs";

/** Prepares one more product now, without waiting for the worker. */
export async function POST() {
  const actor = await requireAdminApi();
  if (isResponse(actor)) return actor;
  try {
    return Response.json({ ok: true, prepared: await prepareNextProduct() });
  } catch (error) {
    return aiFailure(error);
  }
}
