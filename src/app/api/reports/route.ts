import { db } from "@/db";
import { teachers, attendanceRecords, leaveRequests } from "@/db/schema";
import { eq, gte, lte } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/attendance";
import { dateRange, addDays } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = await getSession();
  if (!u || u.role === "TEACHER") return Response.json({ error: "Forbidden" }, { status: 403 });
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") || addDays(new Date().toISOString().slice(0, 10), -6);
  const to = searchParams.get("to") || new Date().toISOString().slice(0, 10);
  const settings = await getSettings();
  const workingDays = (settings.workingDays as number[]) || [1, 2, 3, 4, 5];
  const dates = dateRange(from, to);
  const workingDates = dates.filter((d) => { const [y, m, dd] = d.split("-").map(Number); return workingDays.includes(new Date(Date.UTC(y, m - 1, dd)).getUTCDay()); });

  const tRows = await db.select().from(teachers).where(eq(teachers.isActive, true)).orderBy(teachers.fullName);
  const recs = await db.select().from(attendanceRecords).where(gte(attendanceRecords.date, from), );
  const inRange = recs.filter((r) => r.date >= from && r.date <= to);
  const leaves = await db.select().from(leaveRequests).where(eq(leaveRequests.status, "APPROVED"));
  const inRangeLeaves = leaves.filter((l) => l.endDate >= from && l.startDate <= to);

  const daily = dates.map((d) => {
    const dayRecs = inRange.filter((r) => r.date === d);
    const present = dayRecs.filter((r) => r.status === "PRESENT" || r.status === "CHECKED_OUT").length;
    const late = dayRecs.filter((r) => r.status === "LATE").length;
    const dayLeaves = inRangeLeaves.filter((l) => l.startDate <= d && l.endDate >= d).length;
    const absent = Math.max(0, tRows.length - dayRecs.length - dayLeaves);
    return { day: d, present, late, absent, onLeave: dayLeaves, total: tRows.length };
  });

  const perTeacher = tRows.map((t) => {
    const tr = inRange.filter((r) => r.teacherId === t.id);
    const presentDays = tr.filter((r) => r.status === "PRESENT" || r.status === "CHECKED_OUT").length;
    const lateDays = tr.filter((r) => r.status === "LATE").length;
    const durations = tr.map((r) => r.workingDurationMinutes).filter((x): x is number => x != null);
    const avg = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;
    const totalWorking = workingDates.length;
    const leaveDays = workingDates.filter((d) => inRangeLeaves.some((l) => l.teacherId === t.id && l.startDate <= d && l.endDate >= d)).length;
    const absentDays = Math.max(0, totalWorking - tr.length - leaveDays);
    const pct = totalWorking ? Math.round(((presentDays + lateDays) / totalWorking) * 100) : 0;
    return { teacher: { id: t.id, systemId: t.systemId, fullName: t.fullName, department: t.department }, totalWorkingDays: totalWorking, present: presentDays, late: lateDays, absent: absentDays, onLeave: leaveDays, avgMinutes: avg, pct };
  });

  const totalLate = daily.reduce((a, d) => a + d.late, 0);
  return Response.json({ from, to, daily, perTeacher, totalTeachers: tRows.length, totalLate, workingDaysCount: workingDates.length });
}
