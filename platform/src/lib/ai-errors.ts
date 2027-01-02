import { AiError, type AiErrorKind } from "@/lib/ai-provider";

const texts: Record<AiErrorKind, string> = {
  "no-key": "Avval AI kalitini kiriting.",
  key: "Google bu kalitni qabul qilmadi. Kalitni AI Studio’dan qayta nusxalang.",
  model: "Bu model topilmadi. Ro‘yxatdan boshqasini tanlang.",
  limit: "Tekin limit hozircha tugagan. Birozdan keyin qayta urinib ko‘ring.",
  "daily-limit": "Bugungi limit tugadi. Uni sozlamada oshirish mumkin.",
  busy: "Google AI hozir band yoki sekin. Bir-ikki daqiqadan keyin qayta urinib ko‘ring.",
  failed: "AI javob bermadi. Birozdan keyin qayta urinib ko‘ring."
};

/** An AI failure as the answer staff see. */
export function aiFailure(error: unknown): Response {
  const kind = error instanceof AiError ? error.kind : "failed";
  console.error("AI call failed", error instanceof Error ? error.message : "UnknownError");
  // The provider's own words tell an admin what to fix; anything like a key is cut out.
  const detail = error instanceof AiError ? error.detail.replace(/AIza[\w-]+|AQ\.[\w-]+/g, "[kalit]").slice(0, 300) : "";
  return Response.json({ error: texts[kind], detail }, { status: kind === "no-key" ? 400 : 502 });
}
