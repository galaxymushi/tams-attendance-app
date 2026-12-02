import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSession, hashPassword } from "@/lib/auth";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getSession();
  if (!u || u.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const rows = await db.select({ id: users.id, email: users.email, role: users.role, fullName: users.fullName, teacherId: users.teacherId, isActive: users.isActive, createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt));
  return Response.json(rows);
}

export async function POST(req: Request) {
  const u = await getSession();
  if (!u || u.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const { email, password, role, fullName } = body;
  if (!email || !password || !role || !fullName) return Response.json({ error: "Email, password, role and name required." }, { status: 400 });
  if (!["ADMIN", "HEADTEACHER", "TEACHER"].includes(role)) return Response.json({ error: "Invalid role" }, { status: 400 });
  const dup = await db.select().from(users).where(eq(users.email, String(email).toLowerCase())).limit(1);
  if (dup.length) return Response.json({ error: "Email already exists" }, { status: 409 });
  const [created] = await db.insert(users).values({ email: String(email).toLowerCase(), passwordHash: await hashPassword(String(password)), role, fullName: String(fullName) }).returning();
  await audit(u.id, u.email, "USER_CREATED", `${created.email} (${role})`, clientIp(req));
  return Response.json({ id: created.id, email: created.email, role: created.role }, { status: 201 });
}

export async function PATCH(req: Request) {
  const u = await getSession();
  if (!u || u.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  if (!body.id) return Response.json({ error: "id required" }, { status: 400 });
  const patch: Record<string, unknown> = {};
  if (body.isActive !== undefined) patch.isActive = body.isActive;
  if (body.password) patch.passwordHash = await hashPassword(String(body.password));
  if (body.role) patch.role = body.role;
  if (!Object.keys(patch).length) return Response.json({ error: "Nothing to update" }, { status: 400 });
  const [updated] = await db.update(users).set(patch).where(eq(users.id, body.id)).returning();
  await audit(u.id, u.email, "USER_UPDATED", `${updated.email}: ${Object.keys(patch).join(", ")}`, clientIp(req));
  return Response.json({ ok: true });
}
