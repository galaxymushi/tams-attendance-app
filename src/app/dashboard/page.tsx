import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Card, PageHeader, StatCard, StatusBadge, Avatar, EmptyState, btnSecondary } from "@/components/ui";
import { AttendanceBar } from "@/components/Charts";
import { Users, UserCheck, UserX, Clock, Briefcase, LogOut, Percent, CalendarDays, ArrowRight, Activity } from "lucide-react";
import { db } from "@/db";
import { teachers, attendanceRecords, leaveRequests, auditLogs } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSettings } from "@/lib/attendance";
import { todayInTz, fmtTime, fmtDateTime, addDays } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const settings = await getSettings();
  const today = todayInTz();
  const allTeachers = await db.select().from(teachers).where(eq(teachers.isActive, true));
  const todayRecs = await db.select().from(attendanceRecords).where(eq(attendanceRecords.date, today));
  const leaves = await db.select().from(leaveRequests).where(eq(leaveRequests.status, "APPROVED"));
  const onLeaveToday = new Set(leaves.filter((l) => l.startDate <= today && l.endDate >= today).map((l) => l.teacherId));

  const present = todayRecs.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const late = todayRecs.filter((r) => r.status === "LATE").length;
  const checkedOut = todayRecs.filter((r) => r.status === "CHECKED_OUT" || r.checkOutTime).length;
  const onDuty = todayRecs.filter((r) => r.checkInTime && !r.checkOutTime).length;
  const absent = Math.max(0, allTeachers.length - todayRecs.length - onLeaveToday.size);
  const pct = allTeachers.length ? Math.round(((present + checkedOut) / allTeachers.length) * 100) : 0;

  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const weekRecs = await db.select().from(attendanceRecords);
  const chart = week.map((d) => {
    const dayRecs = weekRecs.filter((r) => r.date === d);
    return {
      day: d.slice(5),
      present: dayRecs.filter((r) => r.status === "PRESENT" || r.status === "CHECKED_OUT").length,
      late: dayRecs.filter((r) => r.status === "LATE").length,
      absent: Math.max(0, allTeachers.length - dayRecs.length),
    };
  });

  const recent = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(10);

  return (
    <AppShell roles={["ADMIN", "HEADTEACHER"]}>
      <PageHeader
        title="Attendance Overview"
        description={`${settings.schoolName} · ${today} (Africa/Dar_es_Salaam) · Deadline ${settings.arrivalDeadline} · Closing ${settings.closingTime}`}
        actions={
          <>
            <Link href="/attendance" className={btnSecondary}>
              Full Register <ArrowRight size={15} />
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Registered teachers" value={allTeachers.length} tone="blue" icon={<Users size={20} />} />
        <StatCard label="Present today" value={present + checkedOut} sub={`${late} late arrivals`} tone="emerald" icon={<UserCheck size={20} />} />
        <StatCard label="Absent today" value={absent} sub={`${onLeaveToday.size} on leave`} tone="rose" icon={<UserX size={20} />} />
        <StatCard label="On duty now" value={onDuty} sub={`${checkedOut} checked out`} tone="indigo" icon={<Briefcase size={20} />} />
        <StatCard label="Late arrivals" value={late} tone="amber" icon={<Clock size={20} />} />
        <StatCard label="Checked out" value={checkedOut} tone="slate" icon={<LogOut size={20} />} />
        <StatCard label="Attendance rate" value={`${pct}%`} sub="Present + checked out" tone="emerald" icon={<Percent size={20} />} />
        <StatCard label="Working days" value={(settings.workingDays as number[]).length} sub="days per week" tone="blue" icon={<CalendarDays size={20} />} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Weekly attendance</h2>
              <p className="text-xs text-slate-500">Last 7 days breakdown</p>
            </div>
          </div>
          <AttendanceBar data={chart} />
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Today&apos;s roll call</h2>
              <p className="text-xs text-slate-500">Showing up to 12 active teachers</p>
            </div>
            <Link href="/attendance" className="text-xs font-semibold text-blue-600 hover:underline">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-3">Teacher</th>
                  <th className="px-2 py-2.5">In</th>
                  <th className="px-2 py-2.5">Out</th>
                  <th className="py-2.5 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allTeachers.slice(0, 12).map((t) => {
                  const r = todayRecs.find((x) => x.teacherId === t.id);
                  const st = onLeaveToday.has(t.id) ? "ON_LEAVE" : !r ? "ABSENT" : r.status;
                  return (
                    <tr key={t.id} className="transition hover:bg-slate-50/80">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={t.fullName} src={t.photoUrl} size="sm" />
                          <span className="truncate font-semibold text-slate-800">{t.fullName}</span>
                        </div>
                      </td>
                      <td className="px-2 py-2.5 font-mono text-xs text-slate-600 tabular-nums">
                        {fmtTime(r?.checkInTime || null)}
                      </td>
                      <td className="px-2 py-2.5 font-mono text-xs text-slate-600 tabular-nums">
                        {fmtTime(r?.checkOutTime || null)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <StatusBadge status={st} />
                      </td>
                    </tr>
                  );
                })}
                {!allTeachers.length && (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState title="No active teachers" description="Add teachers to begin tracking daily attendance." />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Recent system activity</h2>
            <p className="text-xs text-slate-500">Latest audit events across station and portal</p>
          </div>
          <Link href="/audit" className="text-xs font-semibold text-blue-600 hover:underline">
            Full audit log
          </Link>
        </div>
        {recent.length ? (
          <ul className="divide-y divide-slate-100 text-sm">
            {recent.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <Activity size={14} />
                  </span>
                  <div className="min-w-0">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                      {a.action}
                    </span>
                    {a.details && <span className="ml-2 text-slate-600">{a.details}</span>}
                  </div>
                </div>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {fmtDateTime(a.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No activity yet" description="System events will appear here once teachers or admins sign in." />
        )}
      </Card>
    </AppShell>
  );
}
