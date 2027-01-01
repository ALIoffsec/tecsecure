import { getCurrentUser } from "@/lib/auth";
import { pushTest } from "@/lib/push-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/** Sends a trial notification to this very device and says plainly what the push service answered. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (!(await checkRateLimit("push-test", user.id, 10, 10 * 60 * 1000))) return Response.json({ error: "Juda ko‘p urinish." }, { status: 429 });
  const body = await request.json().catch(() => null) as { endpoint?: unknown } | null;
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint.slice(0, 1000) : "";
  return Response.json({ result: endpoint ? await pushTest(user.id, endpoint) : "unknown" });
}
