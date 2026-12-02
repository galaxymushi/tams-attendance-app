"use client";
import { useEffect, useState } from "react";
import { Loader2, CalendarCheck2 } from "lucide-react";
import AppShell from "@/components/AppShell";
import { Card, PageHeader, StatusBadge, Avatar, EmptyState, inputCls, btnPrimary } from "@/components/ui";
import { fmtTime } from "@/lib/time";

interface Row {
  teacher: { id: string; systemId: string; fullName: string; department: string };
  record: { checkInTime: string | null; checkOutTime: string | null; identificationMethod: string; workingDurationMinutes: number | null } | null;
  effectiveStatus: string;
}

export default function AttendancePage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const p = new URLSearchParams({ date });
    if (status) p.set("status", status);
    const res = await fetch(`/api/attendance/records?${p}`);
    const data = await res.json().catch(() => ({ rows: [] }));
    setRows(data.rows || []);
    setLoading(false);
  }
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/attendance/records?date=${encodeURIComponent(new Date().toISOString().slice(0, 10))}`)
      .then((res) => res.json().catch(() => ({ rows: [] })))
      .then((data) => {
        if (!cancelled) {
          setRows(data.rows || []);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <AppShell roles={["ADMIN", "HEADTEACHER"]}>
      <PageHeader
        title="Attendance Records"
        description="Daily register with absent and on-leave statuses computed from school settings and approved leave."
      />

      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <input type="date" className={`${inputCls} sm:w-48`} value={date} onChange={(e) => setDate(e.target.value)} />
          <select className={`${inputCls} sm:w-48`} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option>PRESENT</option>
            <option>LATE</option>
            <option>CHECKED_OUT</option>
            <option>ABSENT</option>
            <option>ON_LEAVE</option>
            <option>INCOMPLETE</option>
          </select>
          <button className={btnPrimary} onClick={load}>Apply</button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
            <Loader2 className="animate-spin text-blue-600" size={18} /> Loading attendance…
          </div>
        ) : rows.length ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-3">Teacher</th>
                  <th className="px-2 py-3">Department</th>
                  <th className="px-2 py-3">Check-in</th>
                  <th className="px-2 py-3">Check-out</th>
                  <th className="px-2 py-3">Method</th>
                  <th className="px-2 py-3">Duration</th>
                  <th className="py-3 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.teacher.id} className="transition hover:bg-slate-50/80">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={r.teacher.fullName} size="sm" />
                        <div>
                          <div className="font-semibold text-slate-900">{r.teacher.fullName}</div>
                          <div className="font-mono text-[11px] text-slate-400">{r.teacher.systemId}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-3 text-slate-600">{r.teacher.department}</td>
                    <td className="px-2 py-3 font-mono text-xs text-slate-700 tabular-nums">
                      {fmtTime(r.record?.checkInTime || null)}
                    </td>
                    <td className="px-2 py-3 font-mono text-xs text-slate-700 tabular-nums">
                      {fmtTime(r.record?.checkOutTime || null)}
                    </td>
                    <td className="px-2 py-3 font-mono text-xs text-slate-500">
                      {r.record?.identificationMethod || "—"}
                    </td>
                    <td className="px-2 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {r.record?.workingDurationMinutes != null
                        ? `${Math.floor(r.record.workingDurationMinutes / 60)}h ${r.record.workingDurationMinutes % 60}m`
                        : "—"}
                    </td>
                    <td className="py-3 pl-2 text-right">
                      <StatusBadge status={r.effectiveStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<CalendarCheck2 size={22} />}
            title="No records for this filter"
            description="Try selecting a different date or clearing the status filter."
          />
        )}
      </Card>
    </AppShell>
  );
}
