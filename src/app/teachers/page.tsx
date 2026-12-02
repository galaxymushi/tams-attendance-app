"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Loader2, Users, CheckCircle2, Minus, Ban } from "lucide-react";
import AppShell from "@/components/AppShell";
import { Card, PageHeader, StatusBadge, Avatar, EmptyState, inputCls, btnPrimary } from "@/components/ui";

interface T {
  id: string;
  systemId: string;
  employeeId: string;
  fullName: string;
  department: string;
  subject: string;
  employmentStatus: string;
  hasBiometric: boolean;
  qrRevoked: boolean;
  isActive: boolean;
}

export default function TeachersPage() {
  const [rows, setRows] = useState<T[]>([]);
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (dept) params.set("department", dept);
    const res = await fetch(`/api/teachers?${params}`);
    setRows(await res.json().catch(() => []));
    setLoading(false);
  }
  useEffect(() => {
    let cancelled = false;
    fetch("/api/teachers")
      .then((res) => res.json().catch(() => []))
      .then((data) => {
        if (!cancelled) {
          setRows(data);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);
  const depts = [...new Set(rows.map((r) => r.department))];

  return (
    <AppShell roles={["ADMIN"]}>
      <PageHeader
        title="Teachers"
        description={`${rows.length} registered staff members`}
        actions={
          <Link href="/teachers/new" className={btnPrimary}>
            <Plus size={17} /> Add Teacher
          </Link>
        }
      />

      <Card className="p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void load();
          }}
          className="flex flex-wrap items-center gap-3"
        >
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
            <input
              className={`${inputCls} pl-10`}
              placeholder="Search name, employee ID, system ID…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select
            className={`${inputCls} sm:w-52`}
            value={dept}
            onChange={(e) => setDept(e.target.value)}
          >
            <option value="">All departments</option>
            {depts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <button type="submit" className={btnPrimary}>
            Filter
          </button>
        </form>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
            <Loader2 className="animate-spin text-blue-600" size={18} /> Loading teachers…
          </div>
        ) : rows.length ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-3">Teacher</th>
                  <th className="px-2 py-3">IDs</th>
                  <th className="px-2 py-3">Department</th>
                  <th className="px-2 py-3">Subject</th>
                  <th className="px-2 py-3">Face</th>
                  <th className="px-2 py-3">QR Card</th>
                  <th className="py-3 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((t) => (
                  <tr key={t.id} className="transition hover:bg-slate-50/80">
                    <td className="py-3 pr-3">
                      <Link href={`/teachers/${t.id}`} className="group flex items-center gap-3">
                        <Avatar name={t.fullName} size="sm" />
                        <span className="font-semibold text-slate-900 group-hover:text-blue-600 group-hover:underline">
                          {t.fullName}
                        </span>
                      </Link>
                    </td>
                    <td className="px-2 py-3">
                      <div className="font-mono text-xs font-semibold text-slate-700">{t.systemId}</div>
                      <div className="font-mono text-[11px] text-slate-400">{t.employeeId}</div>
                    </td>
                    <td className="px-2 py-3 text-slate-600">{t.department}</td>
                    <td className="px-2 py-3 text-slate-600">{t.subject}</td>
                    <td className="px-2 py-3">
                      {t.hasBiometric ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 size={14} /> Registered
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <Minus size={14} /> None
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-3">
                      {t.qrRevoked ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                          <Ban size={13} /> Revoked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-2 text-right">
                      <StatusBadge status={t.isActive ? t.employmentStatus : "TERMINATED"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<Users size={22} />}
            title="No teachers found"
            description="Adjust your search or department filter, or register a new teacher."
          />
        )}
      </Card>
    </AppShell>
  );
}
