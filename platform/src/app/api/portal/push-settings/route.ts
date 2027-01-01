import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PUSH_GROUPS, parsePushEvents } from "@/lib/push-rules";
import { pushPublicKey } from "@/lib/push-server";

export const runtime = "nodejs";

/** Which kinds of news this person gets as phone/computer notifications, and on how many devices. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  const [account, devices] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { pushEvents: true } }),
    prisma.pushSubscription.count({ where: { userId: user.id } })
  ]);
  return Response.json({ available: Boolean(await pushPublicKey()), groups: parsePushEvents(account?.pushEvents) ?? [...PUSH_GROUPS], devices });
}

const schema = z.object({ groups: z.array(z.enum(PUSH_GROUPS)).max(PUSH_GROUPS.length) });

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Tanlov noto‘g‘ri." }, { status: 400 });
  const groups = PUSH_GROUPS.filter(group => parsed.data.groups.includes(group));
  await prisma.user.update({ where: { id: user.id }, data: { pushEvents: groups } });
  return Response.json({ groups });
}
