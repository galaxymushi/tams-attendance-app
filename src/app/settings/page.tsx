"use client";
import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import AppShell from "@/components/AppShell";
import ChangePasswordCard from "@/components/ChangePasswordCard";
import { Card, PageHeader, Alert, inputCls, labelCls, btnPrimary } from "@/components/ui";

interface S {
  schoolName: string;
  logoUrl: string | null;
  openingTime: string;
  arrivalDeadline: string;
  lateThresholdMinutes: number;
  closingTime: string;
  gracePeriodMinutes: number;
  workingDays: number[];
  voiceLanguage: string;
  voiceVolume: number;
  stationTimeoutSeconds: number;
}

const WEEKDAYS = [
  { id: 0, label: "Sun" },
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
];

export default function SettingsPage() {
  const [s, setS] = useState<S | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setS(data);
      });
    return () => { cancelled = true; };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(s),
    });
    setSaving(false);
    setMsg({ text: res.ok ? "Settings saved." : "Failed to save.", ok: res.ok });
  }

  function toggleDay(dayId: number) {
    if (!s) return;
    const current = s.workingDays || [];
    const next = current.includes(dayId)
      ? current.filter((d) => d !== dayId)
      : [...current, dayId].sort((a, b) => a - b);
    setS({ ...s, workingDays: next });
  }

  if (!s) {
    return (
      <AppShell roles={["ADMIN"]}>
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="animate-spin text-blue-600" size={18} /> Loading settings…
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell roles={["ADMIN"]}>
      <PageHeader title="School Settings" description="Schedule rules, kiosk timeout, and voice announcements (Africa/Dar_es_Salaam)." />

      {msg && (
        <Alert variant={msg.ok ? "success" : "error"} className="mb-6 max-w-2xl">
          {msg.text}
        </Alert>
      )}

      <Card className="max-w-2xl p-6 sm:p-8">
        <form onSubmit={save} className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls}>School name</label>
            <input className={inputCls} value={s.schoolName} onChange={(e) => setS({ ...s, schoolName: e.target.value })} />
          </div>

          <div>
            <label className={labelCls}>Opening time</label>
            <input type="time" className={`${inputCls} font-mono`} value={s.openingTime} onChange={(e) => setS({ ...s, openingTime: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Arrival deadline</label>
            <input type="time" className={`${inputCls} font-mono`} value={s.arrivalDeadline} onChange={(e) => setS({ ...s, arrivalDeadline: e.target.value })} />
          </div>

          <div>
            <label className={labelCls}>Grace period (min)</label>
            <input type="number" className={`${inputCls} font-mono`} value={s.gracePeriodMinutes} onChange={(e) => setS({ ...s, gracePeriodMinutes: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls}>Late threshold (min)</label>
            <input type="number" className={`${inputCls} font-mono`} value={s.lateThresholdMinutes} onChange={(e) => setS({ ...s, lateThresholdMinutes: Number(e.target.value) })} />
          </div>

          <div>
            <label className={labelCls}>Closing time</label>
            <input type="time" className={`${inputCls} font-mono`} value={s.closingTime} onChange={(e) => setS({ ...s, closingTime: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Station reset (sec)</label>
            <input type="number" className={`${inputCls} font-mono`} value={s.stationTimeoutSeconds} onChange={(e) => setS({ ...s, stationTimeoutSeconds: Number(e.target.value) })} />
          </div>

          <div>
            <label className={labelCls}>Voice language</label>
            <select className={inputCls} value={s.voiceLanguage} onChange={(e) => setS({ ...s, voiceLanguage: e.target.value })}>
              <option value="en">English</option>
              <option value="sw">Kiswahili</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Voice volume (0–100)</label>
            <input type="number" min={0} max={100} className={`${inputCls} font-mono`} value={s.voiceVolume} onChange={(e) => setS({ ...s, voiceVolume: Number(e.target.value) })} />
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Working days</label>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((d) => {
                const active = (s.workingDays || []).includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDay(d.id)}
                    aria-pressed={active}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-blue-600 text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 sm:col-span-2">
            <button className={btnPrimary} disabled={saving}>
              {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} Save settings
            </button>
          </div>
        </form>
      </Card>

      <div className="mt-6 max-w-2xl">
        <ChangePasswordCard />
      </div>
    </AppShell>
  );
}
