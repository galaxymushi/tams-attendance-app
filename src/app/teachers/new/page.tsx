"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, CheckCircle2, AlertTriangle, Printer, Download, ArrowLeft } from "lucide-react";
import AppShell from "@/components/AppShell";
import { Card, PageHeader, Alert, inputCls, labelCls, btnPrimary, btnSecondary } from "@/components/ui";
import FaceCapture from "@/components/FaceCapture";

export default function NewTeacherPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    employeeId: "",
    phone: "",
    email: "",
    department: "",
    subject: "",
    employmentStatus: "ACTIVE",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{
    id: string;
    systemId: string;
    rawToken: string;
    qrDataUrl: string;
    defaultPassword: string;
  } | null>(null);
  const [consent, setConsent] = useState(false);
  const [faceMode, setFaceMode] = useState(false);
  const [faceDone, setFaceDone] = useState(false);
  const [faceStatus, setFaceStatus] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/teachers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Registration failed.");
      return;
    }
    setCreated({
      id: data.teacher.id,
      systemId: data.teacher.systemId,
      rawToken: data.rawToken,
      qrDataUrl: data.qrDataUrl,
      defaultPassword: data.defaultPassword,
    });
  }

  async function registerFace(descriptor: number[]) {
    if (!created) return;
    const res = await fetch(`/api/teachers/${created.id}/biometric`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ descriptor, consent }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setFaceDone(true);
      setFaceMode(false);
    } else setError(data.error || "Face registration failed.");
  }

  function printCard() {
    const w = window.open("", "_blank");
    if (!w || !created) return;
    w.document.write(
      `<html><head><title>QR Card ${created.systemId}</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:40px}img{width:260px;height:260px}</style></head><body><h2>TAMS — Teacher QR Card</h2><h3>${form.fullName}</h3><p>${created.systemId}</p><img src="${created.qrDataUrl}" /><p>Keep this card safe. Do not share.</p><script>window.onload=()=>window.print()<\/script></body></html>`
    );
    w.document.close();
  }

  return (
    <AppShell roles={["ADMIN"]}>
      <PageHeader
        title="Add Teacher"
        description="Creates the teacher profile, login account, and personal QR credential."
        actions={
          <Link href="/teachers" className={btnSecondary}>
            <ArrowLeft size={16} /> Back to directory
          </Link>
        }
      />

      {!created ? (
        <Card className="max-w-2xl p-6 sm:p-8">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Full name *</label>
              <input className={inputCls} required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Amina Juma" />
            </div>
            <div>
              <label className={labelCls}>Employee ID *</label>
              <input className={`${inputCls} font-mono`} required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} placeholder="EMP-007" />
            </div>
            <div>
              <label className={labelCls}>Phone *</label>
              <input className={inputCls} required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+2557…" />
            </div>
            <div>
              <label className={labelCls}>Email *</label>
              <input className={inputCls} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="teacher@tams.school" />
            </div>
            <div>
              <label className={labelCls}>Department *</label>
              <input className={inputCls} required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Mathematics" />
            </div>
            <div>
              <label className={labelCls}>Subject taught *</label>
              <input className={inputCls} required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Algebra & Calculus" />
            </div>
            <div>
              <label className={labelCls}>Employment status</label>
              <select className={inputCls} value={form.employmentStatus} onChange={(e) => setForm({ ...form, employmentStatus: e.target.value })}>
                <option>ACTIVE</option>
                <option>ON_LEAVE</option>
                <option>TERMINATED</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Login password (optional)</label>
              <input className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Defaults to EMP-ID + 123" />
            </div>
            {error && (
              <div className="sm:col-span-2">
                <Alert variant="error">{error}</Alert>
              </div>
            )}
            <div className="pt-2 sm:col-span-2">
              <button className={btnPrimary} disabled={busy}>
                {busy && <Loader2 className="animate-spin" size={18} />} Create teacher & generate QR
              </button>
            </div>
          </form>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <Alert variant="success">
              Teacher created: <span className="font-mono font-bold">{created.systemId}</span>
            </Alert>
            <p className="mt-3 text-sm text-slate-600">
              Login email: <strong className="font-mono text-slate-900">{form.email}</strong> · Default password:{" "}
              <strong className="font-mono text-slate-900">{created.defaultPassword}</strong>
            </p>
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Personal QR Card
              </p>
              <img src={created.qrDataUrl} alt="QR" className="mx-auto mt-3 h-52 w-52 rounded-xl bg-white p-2 shadow-sm" />
              <p className="font-display mt-3 text-base font-bold text-slate-900">
                {form.fullName} · <span className="font-mono text-sm text-slate-500">{created.systemId}</span>
              </p>
              <div className="mt-4 flex justify-center gap-2.5">
                <button className={btnSecondary} onClick={printCard}>
                  <Printer size={16} /> Print
                </button>
                <a className={btnSecondary} href={created.qrDataUrl} download={`tams-qr-${created.systemId}.png`}>
                  <Download size={16} /> Download
                </a>
              </div>
              <p className="mt-3 text-xs text-slate-500">
                The raw token is shown once. Only its SHA-256 hash is stored.
              </p>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Facial registration (optional)</h2>
            <p className="mt-1 text-sm text-slate-600">
              Requires informed consent while the teacher is present. QR remains available as a fallback.
            </p>
            <label className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm text-slate-700">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 rounded accent-blue-600" />
              <span>
                I confirm the teacher has given informed consent for biometric processing, understands they may withdraw consent at any time, and that only a mathematical face descriptor (not a photo) is stored.
              </span>
            </label>
            {faceDone ? (
              <Alert variant="success" className="mt-4">Face registered successfully.</Alert>
            ) : faceMode ? (
              <div className="mt-4">
                <FaceCapture active={faceMode} onDescriptor={registerFace} onStatus={setFaceStatus} />
                {faceStatus && <p className="mt-2 text-xs font-medium text-slate-500">{faceStatus}</p>}
              </div>
            ) : (
              <button className={`${btnPrimary} mt-4`} disabled={!consent} onClick={() => setFaceMode(true)}>
                Start face registration
              </button>
            )}
            {!consent && !faceDone && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                <AlertTriangle size={14} /> Tick consent to enable face registration.
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-2.5 border-t border-slate-100 pt-5">
              <button className={btnSecondary} onClick={() => router.push(`/teachers/${created.id}`)}>
                View profile
              </button>
              <button className={btnSecondary} onClick={() => router.push("/teachers")}>
                Back to directory
              </button>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
