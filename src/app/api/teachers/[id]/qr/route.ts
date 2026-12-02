import { db } from "@/db";
import { teachers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { generateRawToken, hashToken, qrDataUrl } from "@/lib/qr";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** GET: show own QR (teacher) or any QR (admin). Raw token is only ever returned once at generation time. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (u.role === "TEACHER" && u.teacherId !== id) return Response.json({ error: "Forbidden" }, { status: 403 });
  const rows = await db.select().from(teachers).where(eq(teachers.id, id)).limit(1);
  if (!rows.length) return Response.json({ error: "Not found" }, { status: 404 });
  const t = rows[0];
  // We cannot reconstruct the raw token from its hash. Teacher must regenerate to view a printable QR.
  return Response.json({ systemId: t.systemId, fullName: t.fullName, qrRevoked: t.qrRevoked, qrVersion: t.qrVersion, note: "Regenerate to display a printable QR code. The raw token is never stored." });
}

/** POST: regenerate (revokes old). DELETE: revoke. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (u.role === "TEACHER" && u.teacherId !== id) return Response.json({ error: "Forbidden" }, { status: 403 });
  if (u.role === "HEADTEACHER") return Response.json({ error: "Forbidden" }, { status: 403 });
  const raw = generateRawToken();
  const rows = await db.select().from(teachers).where(eq(teachers.id, id)).limit(1);
  if (!rows.length) return Response.json({ error: "Not found" }, { status: 404 });
  const [updated] = await db.update(teachers).set({ qrTokenHash: hashToken(raw), qrRevoked: false, qrVersion: rows[0].qrVersion + 1, updatedAt: new Date() }).where(eq(teachers.id, id)).returning();
  await audit(u.id, u.email, "QR_REGENERATED", `Regenerated QR for ${updated.systemId} (v${updated.qrVersion})`, clientIp(req));
  return Response.json({ rawToken: raw, qrDataUrl: await qrDataUrl(raw), qrVersion: updated.qrVersion });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u || u.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const { id } = await ctx.params;
  const [updated] = await db.update(teachers).set({ qrRevoked: true, updatedAt: new Date() }).where(eq(teachers.id, id)).returning();
  if (!updated) return Response.json({ error: "Not found" }, { status: 404 });
  await audit(u.id, u.email, "QR_REVOKED", `Revoked QR for ${updated.systemId}`, clientIp(req));
  return Response.json({ ok: true });
}
