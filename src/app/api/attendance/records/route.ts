import { db } from "@/db";
import { teachers, attendanceRecords, leaveRequests } from "@/db/schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/attendance";
import { todayInTz, dateRange, weekdayInTz } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date") || todayInTz();
  const teacherId = searchParams.get("teacherId") || "";
  const department = searchParams.get("department") || "";
  const status = searchParams.get("status") || "";

  const settings = await getSettings();
  const workingDays = (settings.workingDays as number[]) || [1, 2, 3, 4, 5];

  let tRows = await db.select().from(teachers).where(eq(teachers.isActive, true)).orderBy(teachers.fullName);
  if (u.role === "TEACHER") tRows = tRows.filter((t) => t.id === u.teacherId);
  if (teacherId) tRows = tRows.filter((t) => t.id === teacherId);
  if (department) tRows = tRows.filter((t) => t.department === department);

  const recs = await db.select().from(attendanceRecords).where(eq(attendanceRecords.date, date));
  const recByTeacher = new Map(recs.map((r) => [r.teacherId, r]));
  const leaves = await db.select().from(leaveRequests).where(and(eq(leaveRequests.status, "APPROVED"), lte(leaveRequests.startDate, date), gte(leaveRequests.endDate, date)));
  const leaveSet = new Set(leaves.map((l) => l.teacherId));

  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const isWorking = workingDays.includes(wd);
  const isToday = date === todayInTz();

  const rows = tRows.map((t) => {
    const r = recByTeacher.get(t.id);
    let st: string;
    if (leaveSet.has(t.id)) st = "ON_LEAVE";
    else if (!r) st = isWorking ? "ABSENT" : "ABSENT";
    else if (!r.checkOutTime && !isToday && date < todayInTz()) st = "INCOMPLETE";
    else st = r.status;
    return { teacher: { id: t.id, systemId: t.systemId, fullName: t.fullName, department: t.department, subject: t.subject, photoUrl: t.photoUrl }, record: r || null, effectiveStatus: st };
  }).filter((r) => !status || r.effectiveStatus === status);

  return Response.json({ date, isWorking, rows });
}

// History endpoint: ?teacherId=&from=&to=
export async function POST(req: Request) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const from = body.from || todayInTz();
  const to = body.to || todayInTz();
  const teacherId = u.role === "TEACHER" ? u.teacherId : body.teacherId || null;
  const conds = [gte(attendanceRecords.date, from), lte(attendanceRecords.date, to)];
  if (teacherId) conds.push(eq(attendanceRecords.teacherId, teacherId));
  const rows = await db.select().from(attendanceRecords).where(and(...conds)).orderBy(desc(attendanceRecords.date));
  return Response.json(rows);
}
