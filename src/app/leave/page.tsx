"use client";
import { useEffect, useState } from "react";
import { Check, X, Palmtree } from "lucide-react";
import AppShell from "@/components/AppShell";
import { Card, PageHeader, StatusBadge, Alert, EmptyState, inputCls, labelCls, btnPrimary, btnSecondary } from "@/components/ui";

interface L {
  id: string;
  teacherId: string;
  teacherName: string;
  systemId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  createdAt: string;
}

interface TeacherOpt {
  id: string;
  systemId: string;
  fullName: string;
}

export default function LeavePage() {
  const [rows, setRows] = useState<L[]>([]);
  const [teachers, setTeachers] = useState<TeacherOpt[]>([]);
  const [form, setForm] = useState({ teacherId: "", startDate: "", endDate: "", reason: "" });
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [isTeacher, setIsTeacher] = useState(true);

  async function load() {
    const me = await fetch("/api/auth/me").then((r) => r.json()).catch(() => null);
    const teacherRole = me?.role === "TEACHER";
    setIsTeacher(teacherRole);
    const res = await fetch("/api/leave");
    setRows(await res.json().catch(() => []));
    if (!teacherRole) {
      const tRes = await fetch("/api/teachers");
      setTeachers(await tRes.json().catch(() => []));
    }
  }
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const me = await fetch("/api/auth/me").then((r) => r.json()).catch(() => null);
      const teacherRole = me?.role === "TEACHER";
      const res = await fetch("/api/leave");
      const data = await res.json().catch(() => []);
      const tData = !teacherRole
        ? await fetch("/api/teachers").then((r) => r.json()).catch(() => [])
        : [];
      if (!cancelled) {
        setIsTeacher(teacherRole);
        setRows(data);
        setTeachers(tData);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/leave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    setMsg({ text: res.ok ? "Leave request submitted." : data.error || "Failed.", ok: res.ok });
    if (res.ok) {
      setForm({ teacherId: "", startDate: "", endDate: "", reason: "" });
      void load();
    }
  }

  async function review(id: string, status: string) {
    await fetch("/api/leave", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    void load();
  }

  return (
    <AppShell>
      <PageHeader
        title={isTeacher ? "My Leave Requests" : "Leave Requests"}
        description={isTeacher ? "Submit and track your leave applications." : "Review, approve, or record teacher leave applications."}
      />

      {msg && (
        <Alert variant={msg.ok ? "success" : "error"} className="mb-6">
          {msg.text}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">New leave request</h2>
          <form onSubmit={submit} className="mt-4 space-y-4">
            {!isTeacher && (
              <div>
                <label className={labelCls}>Teacher</label>
                <select
                  required
                  className={inputCls}
                  value={form.teacherId}
                  onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
                >
                  <option value="">Select teacher…</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.systemId})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className={labelCls}>Start date</label>
              <input type="date" className={inputCls} required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>End date</label>
              <input type="date" className={inputCls} required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Reason</label>
              <textarea className={inputCls} required rows={3} placeholder="Medical, family, official training…" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </div>
            <button className={`${btnPrimary} w-full`}>Submit request</button>
          </form>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-bold text-slate-900">Submitted requests</h2>
          {rows.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-3">Teacher</th>
                    <th className="px-2 py-3">Period</th>
                    <th className="px-2 py-3">Reason</th>
                    <th className="px-2 py-3">Status</th>
                    {!isTeacher && <th className="py-3 pl-2 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.id} className="transition hover:bg-slate-50/80">
                      <td className="py-3 pr-3 font-semibold text-slate-900">{r.teacherName}</td>
                      <td className="px-2 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {r.startDate} → {r.endDate}
                      </td>
                      <td className="max-w-[220px] truncate px-2 py-3 text-slate-600">{r.reason}</td>
                      <td className="px-2 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      {!isTeacher && (
                        <td className="py-3 pl-2 text-right">
                          {r.status === "PENDING" ? (
                            <span className="inline-flex gap-1.5">
                              <button className={`${btnSecondary} min-h-[32px] px-2.5 py-1 text-xs text-emerald-700`} onClick={() => review(r.id, "APPROVED")}>
                                <Check size={14} /> Approve
                              </button>
                              <button className={`${btnSecondary} min-h-[32px] px-2.5 py-1 text-xs text-rose-700`} onClick={() => review(r.id, "REJECTED")}>
                                <X size={14} /> Reject
                              </button>
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={<Palmtree size={22} />} title="No leave requests" description="Submitted leave applications will appear here." />
          )}
        </Card>
      </div>
    </AppShell>
  );
}
