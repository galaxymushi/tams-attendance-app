"use client";
import { useEffect, useState } from "react";
import { Loader2, Download, CalendarDays, Users, Clock } from "lucide-react";
import AppShell from "@/components/AppShell";
import { Card, PageHeader, StatCard, inputCls, labelCls, btnPrimary, btnSecondary } from "@/components/ui";
import { AttendanceBar } from "@/components/Charts";

interface Report {
  from: string;
  to: string;
  daily: { day: string; present: number; late: number; absent: number }[];
  perTeacher: {
    teacher: { fullName: string; systemId: string; department: string };
    totalWorkingDays: number;
    present: number;
    late: number;
    absent: number;
    onLeave: number;
    avgMinutes: number;
    pct: number;
  }[];
  totalTeachers: number;
  totalLate: number;
  workingDaysCount: number;
}

export default function ReportsPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    const res = await fetch(`/api/reports?${p}`);
    setData(await res.json().catch(() => null));
    setLoading(false);
  }
  useEffect(() => {
    let cancelled = false;
    fetch("/api/reports")
      .then((res) => res.json().catch(() => null))
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <AppShell roles={["ADMIN", "HEADTEACHER"]}>
      <PageHeader
        title="Reports & Analytics"
        description="Live attendance summaries and exportable CSV, Excel, and PDF reports."
        actions={
          <div className="flex flex-wrap gap-2">
            <a className={btnSecondary} href={`/api/reports/export?format=csv&from=${from}&to=${to}`}>
              <Download size={15} /> CSV
            </a>
            <a className={btnSecondary} href={`/api/reports/export?format=xlsx&from=${from}&to=${to}`}>
              <Download size={15} /> Excel
            </a>
            <a className={btnSecondary} href={`/api/reports/export?format=pdf&from=${from}&to=${to}`}>
              <Download size={15} /> PDF
            </a>
          </div>
        }
      />

      <Card className="p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className={labelCls}>From</label>
            <input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>To</label>
            <input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <button className={btnPrimary} onClick={load}>Generate</button>
        </div>
      </Card>

      {loading || !data ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="animate-spin text-blue-600" size={18} /> Loading report…
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <StatCard label="Working days in range" value={data.workingDaysCount} tone="blue" icon={<CalendarDays size={20} />} />
            <StatCard label="Teachers" value={data.totalTeachers} tone="indigo" icon={<Users size={20} />} />
            <StatCard label="Total late arrivals" value={data.totalLate} tone="amber" icon={<Clock size={20} />} />
          </div>

          <Card className="mt-6 p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Daily overview</h2>
            <p className="text-xs text-slate-500">Present, late, and absent totals per working day</p>
            <div className="mt-4">
              <AttendanceBar data={data.daily} />
            </div>
          </Card>

          <Card className="mt-6 p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Per-teacher summary</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-3">Teacher</th>
                    <th className="px-2 py-3">Working days</th>
                    <th className="px-2 py-3">Present</th>
                    <th className="px-2 py-3">Late</th>
                    <th className="px-2 py-3">Absent</th>
                    <th className="px-2 py-3">On leave</th>
                    <th className="px-2 py-3">Avg hours</th>
                    <th className="py-3 pl-2 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.perTeacher.map((r) => (
                    <tr key={r.teacher.systemId} className="transition hover:bg-slate-50/80">
                      <td className="py-3 pr-3 font-semibold text-slate-900">{r.teacher.fullName}</td>
                      <td className="px-2 py-3 font-mono text-xs tabular-nums">{r.totalWorkingDays}</td>
                      <td className="px-2 py-3 font-mono text-xs text-emerald-700 tabular-nums">{r.present}</td>
                      <td className="px-2 py-3 font-mono text-xs text-amber-700 tabular-nums">{r.late}</td>
                      <td className="px-2 py-3 font-mono text-xs text-rose-700 tabular-nums">{r.absent}</td>
                      <td className="px-2 py-3 font-mono text-xs text-violet-700 tabular-nums">{r.onLeave}</td>
                      <td className="px-2 py-3 font-mono text-xs text-slate-600 tabular-nums">{(r.avgMinutes / 60).toFixed(1)}</td>
                      <td className="py-3 pl-2 text-right font-mono text-xs font-bold text-slate-900 tabular-nums">{r.pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </AppShell>
  );
}
