import { db } from "@/db";
import { leaveRequests, teachers } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { audit, notify, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  let rows = await db.select().from(leaveRequests).orderBy(desc(leaveRequests.createdAt));
  if (u.role === "TEACHER") rows = rows.filter((r) => r.teacherId === u.teacherId);
  const withTeacher = await Promise.all(rows.map(async (r) => {
    const t = await db.select({ fullName: teachers.fullName, systemId: teachers.systemId }).from(teachers).where(eq(teachers.id, r.teacherId)).limit(1);
    return { ...r, teacherName: t[0]?.fullName || "—", systemId: t[0]?.systemId || "" };
  }));
  return Response.json(withTeacher);
}

export async function POST(req: Request) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const teacherId = u.role === "TEACHER" ? u.teacherId : body.teacherId;
  if (!teacherId) return Response.json({ error: "teacherId required" }, { status: 400 });
  if (!body.startDate || !body.endDate || !body.reason) return Response.json({ error: "Start date, end date and reason required." }, { status: 400 });
  if (body.endDate < body.startDate) return Response.json({ error: "End date must be after start date." }, { status: 400 });
  const [created] = await db.insert(leaveRequests).values({ teacherId, startDate: body.startDate, endDate: body.endDate, reason: String(body.reason) }).returning();
  await audit(u.id, u.email, "LEAVE_REQUESTED", `Leave ${body.startDate}..${body.endDate}`, clientIp(req));
  await notify(null, teacherId, "LEAVE_REQUEST", "Leave request submitted", `Leave requested for ${body.startDate} to ${body.endDate}.`);
  return Response.json(created, { status: 201 });
}

export async function PATCH(req: Request) {
  const u = await getSession();
  if (!u || u.role === "TEACHER") return Response.json({ error: "Only admin/headteacher can review leave" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const { id, status } = body;
  if (!id || !["APPROVED", "REJECTED"].includes(status)) return Response.json({ error: "id and status APPROVED|REJECTED required" }, { status: 400 });
  const [updated] = await db.update(leaveRequests).set({ status, reviewedBy: u.id, reviewedAt: new Date() }).where(eq(leaveRequests.id, id)).returning();
  if (!updated) return Response.json({ error: "Not found" }, { status: 404 });
  await audit(u.id, u.email, "LEAVE_" + status, `Leave ${id} ${status}`, clientIp(req));
  await notify(null, updated.teacherId, "LEAVE_" + status, `Leave ${status.toLowerCase()}`, `Your leave request (${updated.startDate} to ${updated.endDate}) was ${status.toLowerCase()}.`);
  return Response.json(updated);
}
