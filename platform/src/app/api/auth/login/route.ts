import { clientIp } from "@/lib/client-ip";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { beginSignIn } from "@/lib/two-factor";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";
import { blockedResponse, holderState } from "@/lib/sign-in-identity";

export const runtime = "nodejs";
const dummyPasswordHash = bcrypt.hash("not-a-valid-user-password", 12);

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "So‘rov JSON formatida bo‘lishi kerak." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return Response.json({ error: "Email yoki parol noto‘g‘ri." }, { status: 400 });
  }
  const ip = clientIp(request);
  const identity = createHash("sha256").update(`${parsed.data.email}:${ip}`).digest("hex");
  const accountIdentity = createHash("sha256").update(parsed.data.email).digest("hex");
  if (!(await checkRateLimit("login", identity, 10, 15 * 60 * 1000)) || !(await checkRateLimit("login-account", accountIdentity, 50, 15 * 60 * 1000))) {
    return Response.json({ error: "Kirish urinishlari limiti oshdi. 15 daqiqadan so‘ng qayta urinib ko‘ring." }, { status: 429 });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    const passwordHash = user?.passwordHash ?? await dummyPasswordHash;
    const passwordMatches = await bcrypt.compare(parsed.data.password, passwordHash);
    // Only after the right password does a blocked account learn that it is blocked (no account probing).
    if (user && passwordMatches && holderState(user) === "blocked") return blockedResponse();
    const valid = Boolean(user?.active && !user.deletedAt && passwordMatches);
    if (!valid || !user) {
      return Response.json({ error: "Email yoki parol noto‘g‘ri." }, { status: 401 });
    }
    // One sign-in page for everyone: the role decides where the person lands (staff: the admin panel only).
    const staffRole = user.role === "ADMIN" || user.role === "STAFF" || user.role === "FOUNDER";
    // With two-factor on, the password only earns a ticket; the session waits for the authenticator code.
    const started = await beginSignIn(user.id, staffRole);
    if ("twoFactor" in started) return Response.json({ twoFactor: started.twoFactor });
    return Response.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    console.error("Login failed", error);
    return Response.json({ error: "Kirish vaqtida xatolik yuz berdi." }, { status: 500 });
  }
}
