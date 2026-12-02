"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Loader2, RefreshCw, Ban, Trash2, Printer, Download, ArrowLeft, ScanFace, AlertTriangle, Pencil, Save } from "lucide-react";
import AppShell from "@/components/AppShell";
import { Card, PageHeader, StatusBadge, Avatar, Alert, inputCls, labelCls, btnPrimary, btnSecondary, btnDanger } from "@/components/ui";
import FaceCapture from "@/components/FaceCapture";

interface T {
  id: string;
  systemId: string;
  employeeId: string;
  fullName: string;
  phone: string;
  email: string;
  department: string;
  subject: string;
  employmentStatus: string;
  photoUrl: string | null;
  hasBiometric: boolean;
  qrRevoked: boolean;
  qrVersion: number;
  isActive: boolean;
}

export default function TeacherDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [t, setT] = useState<T | null>(null);
  const [qr, setQr] = useState<{ qrDataUrl: string; qrVersion: number } | null>(null);
  const [msg, setMsg] = useState<{ text: string; variant: "info" | "success" | "error" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [faceMode, setFaceMode] = useState(false);
  const [faceStatus, setFaceStatus] = useState("");
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: "",
    phone: "",
    department: "",
    subject: "",
    employmentStatus: "ACTIVE",
  });

  async function load() {
    const res = await fetch(`/api/teachers/${id}`);
    const data: T | null = await res.json().catch(() => null);
    setT(data);
    if (data) {
      setEditForm({
        fullName: data.fullName,
        phone: data.phone,
        department: data.department,
        subject: data.subject,
        employmentStatus: data.employmentStatus,
      });
    }
  }
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/teachers/${id}`)
      .then((res) => res.json().catch(() => null))
      .then((data: T | null) => {
        if (!cancelled) {
          setT(data);
          if (data) {
            setEditForm({
              fullName: data.fullName,
              phone: data.phone,
              department: data.department,
              subject: data.subject,
              employmentStatus: data.employmentStatus,
            });
          }
        }
      });
    return () => { cancelled = true; };
  }, [id]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/teachers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) {
      setEditing(false);
      setMsg({ text: "Teacher profile updated.", variant: "success" });
      void load();
    } else {
      setMsg({ text: data.error || "Failed to update profile.", variant: "error" });
    }
  }

  async function regen() {
    setBusy(true);
    const res = await fetch(`/api/teachers/${id}/qr`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) {
      setQr({ qrDataUrl: data.qrDataUrl, qrVersion: data.qrVersion });
      setMsg({ text: "New QR generated. The previous card is now revoked.", variant: "success" });
      void load();
    } else setMsg({ text: data.error || "Failed.", variant: "error" });
  }

  async function revoke() {
    if (!confirm("Revoke this QR? The teacher will not be able to check in with it.")) return;
    const res = await fetch(`/api/teachers/${id}/qr`, { method: "DELETE" });
    setMsg({ text: res.ok ? "QR revoked." : "Failed to revoke.", variant: res.ok ? "info" : "error" });
    void load();
  }

  async function registerFace(descriptor: number[]) {
    const res = await fetch(`/api/teachers/${id}/biometric`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ descriptor, consent }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setFaceMode(false);
      setConsent(false);
      setMsg({ text: "Face biometric descriptor registered successfully.", variant: "success" });
      void load();
    } else {
      setFaceMode(false);
      setMsg({ text: data.error || "Face registration failed.", variant: "error" });
    }
  }

  async function deleteFace() {
    if (!confirm("Delete the stored face reference? This cannot be undone.")) return;
    const res = await fetch(`/api/teachers/${id}/biometric`, { method: "DELETE" });
    setMsg({ text: res.ok ? "Face reference deleted." : "Failed.", variant: res.ok ? "info" : "error" });
    void load();
  }

  async function deactivate() {
    if (!confirm("Deactivate this teacher? History is preserved.")) return;
    await fetch(`/api/teachers/${id}`, { method: "DELETE" });
    router.push("/teachers");
  }

  function printCard() {
    if (!qr || !t) return;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      `<html><head><title>QR Card ${t.systemId}</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:40px}img{width:260px;height:260px}</style></head><body><h2>TAMS — Teacher QR Card</h2><h3>${t.fullName}</h3><p>${t.systemId}</p><img src="${qr.qrDataUrl}" /><script>window.onload=()=>window.print()<\/script></body></html>`
    );
    w.document.close();
  }

  if (!t) {
    return (
      <AppShell roles={["ADMIN", "HEADTEACHER", "TEACHER"]}>
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="animate-spin text-blue-600" size={18} /> Loading profile…
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell roles={["ADMIN", "HEADTEACHER", "TEACHER"]}>
      <div className="mb-4">
        <Link href="/teachers" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800">
          <ArrowLeft size={14} /> Back to Teachers
        </Link>
      </div>

      <PageHeader
        title={t.fullName}
        description={`${t.systemId} · ${t.employeeId} · ${t.department} · ${t.subject}`}
        actions={<StatusBadge status={t.isActive ? t.employmentStatus : "TERMINATED"} />}
      />

      {msg && <Alert variant={msg.variant} className="mb-6">{msg.text}</Alert>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-4">
              <Avatar name={t.fullName} src={t.photoUrl} size="lg" />
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">Teacher Profile</h2>
                <p className="font-mono text-xs text-slate-500">{t.systemId} · {t.employeeId}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`${btnSecondary} min-h-[34px] px-3 py-1.5 text-xs`}
            >
              <Pencil size={13} /> {editing ? "Cancel" : "Edit"}
            </button>
          </div>

          {editing ? (
            <form onSubmit={saveProfile} className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelCls}>Full name</label>
                <input className={inputCls} required value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Phone</label>
                <input className={inputCls} required value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Department</label>
                <input className={inputCls} required value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Subject</label>
                <input className={inputCls} required value={editForm.subject} onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select className={inputCls} value={editForm.employmentStatus} onChange={(e) => setEditForm({ ...editForm, employmentStatus: e.target.value })}>
                  <option>ACTIVE</option>
                  <option>ON_LEAVE</option>
                  <option>TERMINATED</option>
                </select>
              </div>
              <div className="pt-1 sm:col-span-2">
                <button className={btnPrimary} disabled={busy}>
                  <Save size={15} /> Save profile
                </button>
              </div>
            </form>
          ) : (
            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Phone</dt>
                <dd className="mt-1 font-medium text-slate-800">{t.phone}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Email</dt>
                <dd className="mt-1 truncate font-medium text-slate-800">{t.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Face recognition</dt>
                <dd className="mt-1 font-medium text-slate-800">{t.hasBiometric ? "Registered" : "Not registered"}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">QR credential</dt>
                <dd className="mt-1 font-mono font-medium text-slate-800">
                  v{t.qrVersion} {t.qrRevoked ? "(revoked)" : "(active)"}
                </dd>
              </div>
            </dl>
          )}

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="font-display text-base font-bold text-slate-900">Biometric Face Recognition</h3>
            <p className="mt-1 text-xs text-slate-500">
              Only a mathematical 128-number descriptor is stored server-side (no raw photo).
            </p>
            <label className="mt-3 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-blue-600"
              />
              <span>Teacher has provided informed consent to capture and store a face descriptor.</span>
            </label>
            {faceMode ? (
              <div className="mt-4">
                <FaceCapture active={faceMode} onDescriptor={registerFace} onStatus={setFaceStatus} />
                {faceStatus && <p className="mt-2 text-xs font-medium text-slate-500">{faceStatus}</p>}
                <button className={`${btnSecondary} mt-3`} onClick={() => setFaceMode(false)}>
                  Cancel capture
                </button>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <button className={btnPrimary} disabled={!consent} onClick={() => setFaceMode(true)}>
                  <ScanFace size={16} /> {t.hasBiometric ? "Re-register face" : "Register face"}
                </button>
                {t.hasBiometric && (
                  <button className={btnDanger} onClick={deleteFace}>
                    <Trash2 size={16} /> Delete face
                  </button>
                )}
              </div>
            )}
            {!consent && !faceMode && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                <AlertTriangle size={13} /> Tick consent above to capture a face descriptor.
              </p>
            )}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700">Danger zone</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={btnDanger} onClick={deactivate}>
                <Ban size={16} /> Deactivate teacher
              </button>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">QR Credential</h2>
          <p className="mt-1 text-sm text-slate-500">
            Only the SHA-256 token hash is stored. Regenerating revokes the previous card immediately.
          </p>
          {qr ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center">
              <img src={qr.qrDataUrl} alt="QR" className="mx-auto h-52 w-52 rounded-xl bg-white p-2 shadow-sm" />
              <p className="mt-2 font-mono text-xs font-semibold text-slate-600">Version {qr.qrVersion}</p>
              <div className="mt-3 flex justify-center gap-2">
                <button className={btnSecondary} onClick={printCard}>
                  <Printer size={16} /> Print
                </button>
                <a className={btnSecondary} href={qr.qrDataUrl} download={`tams-qr-${t.systemId}.png`}>
                  <Download size={16} /> Download
                </a>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500">
              No printable QR displayed. Generate a new card below to print or download.
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button className={btnPrimary} disabled={busy} onClick={regen}>
              {busy ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />} Regenerate QR
            </button>
            <button className={btnDanger} onClick={revoke}>
              <Ban size={16} /> Revoke QR
            </button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
