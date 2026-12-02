import { db } from "@/db";
import { notifications } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  let rows = await db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(100);
  if (u.role === "TEACHER") rows = rows.filter((n) => n.teacherId === u.teacherId || n.userId === u.id);
  else if (u.role === "HEADTEACHER") rows = rows.filter((n) => n.userId === u.id || n.userId === null);
  return Response.json(rows);
}

export async function PATCH(req: Request) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (body.markAll) {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, u.id));
    return Response.json({ ok: true });
  }
  if (body.id) {
    await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.id, body.id)));
    return Response.json({ ok: true });
  }
  return Response.json({ error: "id or markAll required" }, { status: 400 });
}
