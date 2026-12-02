import { db } from "@/db";
import { teachers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** POST: register biometric descriptor (admin only, with consent). DELETE: revoke/delete. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u || u.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const { descriptor, consent } = body;
  if (!consent) return Response.json({ error: "Informed consent for biometric processing is required." }, { status: 400 });
  if (!Array.isArray(descriptor) || descriptor.length !== 128 || !descriptor.every((n: unknown) => typeof n === "number" && Number.isFinite(n))) {
    return Response.json({ error: "Invalid face descriptor. Registration failed — please retry with a clear face capture." }, { status: 400 });
  }
  const rows = await db.select().from(teachers).where(eq(teachers.id, id)).limit(1);
  if (!rows.length) return Response.json({ error: "Teacher not found" }, { status: 404 });
  const [updated] = await db.update(teachers).set({
    biometricDescriptor: descriptor, biometricConsent: true, biometricRegisteredAt: new Date(), updatedAt: new Date(),
  }).where(eq(teachers.id, id)).returning();
  await audit(u.id, u.email, "BIOMETRIC_REGISTERED", `Registered face for ${updated.systemId}`, clientIp(req));
  return Response.json({ ok: true, systemId: updated.systemId });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (u.role === "TEACHER" && u.teacherId !== id) return Response.json({ error: "Forbidden" }, { status: 403 });
  if (u.role === "HEADTEACHER") return Response.json({ error: "Forbidden" }, { status: 403 });
  const [updated] = await db.update(teachers).set({ biometricDescriptor: null, biometricConsent: false, biometricRegisteredAt: null, updatedAt: new Date() }).where(eq(teachers.id, id)).returning();
  if (!updated) return Response.json({ error: "Not found" }, { status: 404 });
  await audit(u.id, u.email, "BIOMETRIC_DELETED", `Deleted face reference for ${updated.systemId}`, clientIp(req));
  return Response.json({ ok: true });
}
