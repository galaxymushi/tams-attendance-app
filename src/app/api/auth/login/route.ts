import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPassword, createSession } from "@/lib/auth";
import { audit, clientIp } from "@/lib/audit";
import { checkRateLimit, resetRateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json().catch(() => ({}));
    if (!email || !password) {
      return Response.json({ error: "Email and password required." }, { status: 400 });
    }
    const normalizedEmail = String(email).toLowerCase().trim();
    const ip = clientIp(req) || "unknown";
    const rlKey = `login:${ip}:${normalizedEmail}`;
    const rl = checkRateLimit(rlKey, 10, 5 * 60 * 1000);
    if (!rl.ok) {
      return Response.json(
        { error: `Too many sign-in attempts. Please wait ${rl.retryAfterSeconds}s and try again.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const rows = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
    const u = rows[0];
    if (!u || !u.isActive || !(await verifyPassword(String(password), u.passwordHash))) {
      await audit(null, normalizedEmail, "LOGIN_FAILED", "Invalid credentials", ip).catch(() => {});
      return Response.json({ error: "Invalid email or password." }, { status: 401 });
    }

    resetRateLimit(rlKey);
    await createSession({
      id: u.id,
      email: u.email,
      role: u.role as "ADMIN" | "HEADTEACHER" | "TEACHER",
      fullName: u.fullName,
      teacherId: u.teacherId,
    });
    await audit(u.id, u.email, "LOGIN", "Successful login", ip).catch(() => {});
    return Response.json({ ok: true, role: u.role });
  } catch (err) {
    console.error("Login error:", err);
    return Response.json(
      { error: "Database error during sign in. Ensure the database is reachable and initialized." },
      { status: 500 }
    );
  }
}
