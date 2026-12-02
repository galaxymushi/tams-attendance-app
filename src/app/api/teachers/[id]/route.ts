import { db } from "@/db";
import { teachers, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const rows = await db.select().from(teachers).where(eq(teachers.id, id)).limit(1);
  if (!rows.length) return Response.json({ error: "Not found" }, { status: 404 });
  if (u.role === "TEACHER" && u.teacherId !== id) return Response.json({ error: "Forbidden" }, { status: 403 });
  const { biometricDescriptor, qrTokenHash, ...rest } = rows[0];
  return Response.json({ ...rest, hasBiometric: !!biometricDescriptor });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const allowedAdmin = ["fullName", "phone", "email", "department", "subject", "employmentStatus", "photoUrl", "isActive"];
  const allowedTeacher = ["phone", "photoUrl"];
  const allowed = u.role === "ADMIN" ? allowedAdmin : u.role === "TEACHER" && u.teacherId === id ? allowedTeacher : [];
  if (!allowed.length) return Response.json({ error: "Forbidden" }, { status: 403 });
  const patch: Record<string, unknown> = {};
  for (const k of allowed) if (body[k] !== undefined) patch[k] = body[k];
  if (!Object.keys(patch).length) return Response.json({ error: "Nothing to update" }, { status: 400 });
  if (patch.email) {
    const dup = await db.select().from(teachers).where(eq(teachers.email, String(patch.email).toLowerCase())).limit(1);
    if (dup.length && dup[0].id !== id) return Response.json({ error: "Email already in use" }, { status: 409 });
    patch.email = String(patch.email).toLowerCase();
  }
  const [updated] = await db.update(teachers).set({ ...patch, updatedAt: new Date() }).where(eq(teachers.id, id)).returning();
  await audit(u.id, u.email, "TEACHER_UPDATED", `Updated ${updated.systemId}: ${Object.keys(patch).join(", ")}`, clientIp(req));
  const { biometricDescriptor, qrTokenHash, ...rest } = updated;
  return Response.json({ ...rest, hasBiometric: !!biometricDescriptor });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u || u.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const { id } = await ctx.params;
  const rows = await db.select().from(teachers).where(eq(teachers.id, id)).limit(1);
  if (!rows.length) return Response.json({ error: "Not found" }, { status: 404 });
  // Soft delete: deactivate teacher and linked user account (preserve history)
  const [updated] = await db.update(teachers).set({ isActive: false, employmentStatus: "TERMINATED", updatedAt: new Date() }).where(eq(teachers.id, id)).returning();
  await db.update(users).set({ isActive: false, updatedAt: new Date() }).where(eq(users.teacherId, id));
  await audit(u.id, u.email, "TEACHER_DEACTIVATED", `Deactivated ${updated.systemId} ${updated.fullName}`, clientIp(req));
  return Response.json({ ok: true });
}
