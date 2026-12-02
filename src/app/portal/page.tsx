"use client";
import { useEffect, useState } from "react";
import { Loader2, Printer, Download, RefreshCw, UserCheck, Clock, Briefcase } from "lucide-react";
import AppShell from "@/components/AppShell";
import ChangePasswordCard from "@/components/ChangePasswordCard";
import { Card, PageHeader, StatCard, StatusBadge, Alert, EmptyState, btnPrimary, btnSecondary } from "@/components/ui";
import { fmtTime } from "@/lib/time";

interface Rec {
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  status: string;
  identificationMethod: string;
  workingDurationMinutes: number | null;
}
interface Me {
  id: string;
  email: string;
  fullName: string;
  teacherId: string | null;
}

export default function PortalPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [recs, setRecs] = useState<Rec[]>([]);
  const [qr, setQr] = useState<{ qrDataUrl: string; qrVersion: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const m = await fetch("/api/auth/me").then((r) => r.json()).catch(() => null);
      if (cancelled) return;
      setMe(m);
      if (m?.teacherId) {
        const res = await fetch("/api/attendance/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teacherId: m.teacherId, from: "1970-01-01", to: "2999-12-31" }),
        });
        const data = await res.json().catch(() => []);
        if (!cancelled) setRecs(data);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  async function regen() {
    if (!me?.teacherId) return;
    const res = await fetch(`/api/teachers/${me.teacherId}/qr`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setQr({ qrDataUrl: data.qrDataUrl, qrVersion: data.qrVersion });
      setMsg("New QR generated. Your previous card is now revoked.");
    } else setMsg(data.error || "Failed.");
  }

  function printCard() {
    if (!qr) return;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      `<html><head><title>My QR</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:40px}img{width:260px;height:260px}</style></head><body><h2>TAMS — My QR Card</h2><img src="${qr.qrDataUrl}" /><script>window.onload=()=>window.print()<\/script></body></html>`
    );
    w.document.close();
  }

  if (!me) {
    return (
      <AppShell roles={["TEACHER"]}>
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="animate-spin text-blue-600" size={18} /> Loading portal…
        </div>
      </AppShell>
    );
  }

  const present = recs.filter((r) => r.status === "PRESENT" || r.status === "CHECKED_OUT").length;
  const late = recs.filter((r) => r.status === "LATE").length;
  const timed = recs.filter((r) => r.workingDurationMinutes != null);
  const avg = timed.length
    ? timed.reduce((a, r) => a + (r.workingDurationMinutes || 0), 0) / timed.length
    : 0;

  return (
    <AppShell roles={["TEACHER"]}>
      <PageHeader title="My Portal" description={`${me.fullName} · ${me.email}`} />

      {msg && <Alert variant="info" className="mb-6">{msg}</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Days present" value={present} tone="emerald" icon={<UserCheck size={20} />} />
        <StatCard label="Days late" value={late} tone="amber" icon={<Clock size={20} />} />
        <StatCard label="Avg working hours" value={avg ? (avg / 60).toFixed(1) : "—"} tone="blue" icon={<Briefcase size={20} />} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">My QR code</h2>
          <p className="mt-1 text-sm text-slate-500">
            Generate a printable QR card. Regenerating immediately revokes your previous card.
          </p>
          {qr ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center">
              <img src={qr.qrDataUrl} alt="My QR" className="mx-auto h-52 w-52 rounded-xl bg-white p-2 shadow-sm" />
              <p className="mt-2 font-mono text-xs font-semibold text-slate-600">Version {qr.qrVersion}</p>
              <div className="mt-3 flex justify-center gap-2">
                <button className={btnSecondary} onClick={printCard}>
                  <Printer size={16} /> Print
                </button>
                <a className={btnSecondary} href={qr.qrDataUrl} download="my-tams-qr.png">
                  <Download size={16} /> Download
                </a>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500">
              No QR displayed yet. Click below to generate a printable card.
            </div>
          )}
          <button className={`${btnPrimary} mt-5`} onClick={regen}>
            <RefreshCw size={16} /> Generate / regenerate my QR
          </button>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">Attendance history</h2>
          <div className="mt-4 max-h-[420px] overflow-y-auto">
            {recs.length ? (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-2">Date</th>
                    <th className="px-2 py-2.5">In</th>
                    <th className="px-2 py-2.5">Out</th>
                    <th className="py-2.5 pl-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recs.slice(0, 60).map((r) => (
                    <tr key={r.date} className="transition hover:bg-slate-50/80">
                      <td className="py-2.5 pr-2 font-mono text-xs font-medium text-slate-800">{r.date}</td>
                      <td className="px-2 py-2.5 font-mono text-xs text-slate-600 tabular-nums">{fmtTime(r.checkInTime)}</td>
                      <td className="px-2 py-2.5 font-mono text-xs text-slate-600 tabular-nums">{fmtTime(r.checkOutTime)}</td>
                      <td className="py-2.5 pl-2 text-right"><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState title="No records yet" description="Use the attendance station to check in." />
            )}
          </div>
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">
            Attendance timestamps are immutable. Contact administration for corrections.
          </p>
        </Card>
      </div>

      <div className="mt-6">
        <ChangePasswordCard />
      </div>
    </AppShell>
  );
}
