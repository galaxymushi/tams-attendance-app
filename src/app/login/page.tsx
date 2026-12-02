"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2, Eye, EyeOff, ArrowLeft, ShieldCheck, ScanFace } from "lucide-react";
import { inputCls, labelCls, btnPrimary, Alert } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Login failed.");
      return;
    }
    router.push(data.role === "TEACHER" ? "/portal" : "/dashboard");
    router.refresh();
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="bg-grid-dark relative hidden flex-col justify-between bg-[#070D19] p-10 text-white lg:flex xl:p-14">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/30">
              <GraduationCap size={22} />
            </div>
            <div>
              <p className="font-display text-lg font-bold leading-none">TAMS</p>
              <p className="mt-0.5 text-xs text-slate-400">Teacher Attendance System</p>
            </div>
          </Link>
          <Link
            href="/station"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <ScanFace size={15} /> Open Station
          </Link>
        </div>

        <div className="max-w-md">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-300">
            Staff &amp; Admin Portal
          </p>
          <h2 className="font-display mt-4 text-4xl font-bold leading-tight tracking-tight">
            Manage attendance, leave &amp; reports from one place.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Administrators and headteachers get live daily attendance analytics and exports; teachers can view history, manage leave requests, and print their personal QR cards.
          </p>
          <div className="mt-8 grid gap-3 text-xs text-slate-300">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
              <ShieldCheck size={18} className="shrink-0 text-emerald-400" />
              <span>Server-verified QR hashes and liveness-checked facial descriptors.</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">TAMS · Timezone Africa/Dar_es_Salaam</p>
      </section>

      <section className="bg-canvas-light flex flex-col justify-center px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-md">
          <Link
            href="/"
            className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-800"
          >
            <ArrowLeft size={14} /> Back to home
          </Link>

          <div className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-8">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/25 lg:hidden">
                <GraduationCap size={22} />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">Sign in to TAMS</h1>
                <p className="text-sm text-slate-500">Enter your school account credentials</p>
              </div>
            </div>

            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className={labelCls}>Email address</label>
                <input
                  id="login-email"
                  className={inputCls}
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@school.edu"
                />
              </div>

              <div>
                <label htmlFor="login-password" className={labelCls}>Password</label>
                <div className="relative">
                  <input
                    id="login-password"
                    className={`${inputCls} pr-11`}
                    type={showPw ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {error && <Alert variant="error">{error}</Alert>}

              <button className={`${btnPrimary} w-full py-3`} disabled={busy}>
                {busy && <Loader2 className="animate-spin" size={18} />}
                Sign in
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-400">
              Teachers checking in at the gate can use the{" "}
              <Link href="/station" className="font-semibold text-blue-600 hover:underline">
                Attendance Station
              </Link>{" "}
              without signing in.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
