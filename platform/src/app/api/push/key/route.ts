import { pushPublicKey } from "@/lib/push-server";

export const dynamic = "force-dynamic";

/** The public VAPID key browsers subscribe with; null while phone/computer notifications are off. */
export async function GET() {
  return Response.json({ publicKey: pushPublicKey() }, { headers: { "Cache-Control": "no-store" } });
}
