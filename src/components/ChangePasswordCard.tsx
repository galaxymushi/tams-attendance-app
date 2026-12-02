"use client";
import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { Card, Alert, inputCls, labelCls, btnPrimary } from "@/components/ui";

export default function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setMsg({ text: "New password must be at least 8 characters.", ok: false });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg({ text: "New passwords do not match.", ok: false });
      return;
    }
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMsg({ text: "Password updated successfully.", ok: true });
    } else {
      setMsg({ text: data.error || "Could not update password.", ok: false });
    }
  }

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
          <KeyRound size={17} />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">Change password</h2>
          <p className="text-xs text-slate-500">Use at least 8 characters for your account password.</p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <label className={labelCls}>Current password</label>
          <input
            type="password"
            required
            className={inputCls}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>New password</label>
          <input
            type="password"
            required
            minLength={8}
            className={inputCls}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Confirm new password</label>
          <input
            type="password"
            required
            minLength={8}
            className={inputCls}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        {msg && (
          <div className="sm:col-span-3">
            <Alert variant={msg.ok ? "success" : "error"}>{msg.text}</Alert>
          </div>
        )}
        <div className="sm:col-span-3">
          <button className={btnPrimary} disabled={busy}>
            {busy && <Loader2 className="animate-spin" size={16} />} Update password
          </button>
        </div>
      </form>
    </Card>
  );
}
