"use client";
import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import AppShell from "@/components/AppShell";
import { Card, PageHeader, EmptyState, btnSecondary } from "@/components/ui";
import { fmtDateTime } from "@/lib/time";

interface N {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const [rows, setRows] = useState<N[]>([]);
  async function load() {
    const res = await fetch("/api/notifications");
    setRows(await res.json().catch(() => []));
  }
  useEffect(() => {
    let cancelled = false;
    fetch("/api/notifications")
      .then((res) => res.json().catch(() => []))
      .then((data) => {
        if (!cancelled) setRows(data);
      });
    return () => { cancelled = true; };
  }, []);

  async function markAll() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    void load();
  }

  return (
    <AppShell>
      <PageHeader
        title="Notifications"
        description="Leave decisions, late alerts, and credential updates."
        actions={
          <button className={btnSecondary} onClick={markAll}>
            <CheckCheck size={16} /> Mark all read
          </button>
        }
      />
      <Card className="divide-y divide-slate-100 overflow-hidden">
        {rows.map((n) => (
          <div key={n.id} className={`flex items-start gap-3.5 p-5 transition ${n.isRead ? "bg-white" : "bg-blue-50/60"}`}>
            <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${n.isRead ? "bg-slate-100 text-slate-500" : "bg-blue-100 text-blue-700"}`}>
              <Bell size={17} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">{n.title}</p>
                {!n.isRead && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600" />}
              </div>
              <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
              <p className="mt-1.5 font-mono text-[11px] text-slate-400">{fmtDateTime(n.createdAt)}</p>
            </div>
          </div>
        ))}
        {!rows.length && (
          <EmptyState icon={<Bell size={22} />} title="All caught up" description="You have no notifications right now." />
        )}
      </Card>
    </AppShell>
  );
}
