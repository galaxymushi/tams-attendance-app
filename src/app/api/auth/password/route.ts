import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession, hashPassword, verifyPassword } from "@/lib/auth";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const currentPassword = String(body.currentPassword || "");
  const newPassword = String(body.newPassword || "");

  if (!currentPassword || !newPassword) {
    return Response.json({ error: "Current and new password are required." }, { status: 400 });
  }
  if (newPassword.length < 8) {
    return Response.json({ error: "New password must be at least 8 characters." }, { status: 400 });
  }

  const rows = await db.select().from(users).where(eq(users.id, u.id)).limit(1);
  if (!rows.length || !(await verifyPassword(currentPassword, rows[0].passwordHash))) {
    return Response.json({ error: "Current password is incorrect." }, { status: 401 });
  }

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(newPassword), updatedAt: new Date() })
    .where(eq(users.id, u.id));

  await audit(u.id, u.email, "PASSWORD_CHANGED", "User changed own password", clientIp(req));
  return Response.json({ ok: true });
}
