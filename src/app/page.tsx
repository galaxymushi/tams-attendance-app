import Link from "next/link";
import { GraduationCap, ScanFace, LayoutDashboard, ArrowRight, ShieldCheck, Clock } from "lucide-react";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/attendance";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSession().catch(() => null);
  let settings = { schoolName: "TAMS School", arrivalDeadline: "07:30", closingTime: "16:30" };
  try {
    settings = await getSettings();
  } catch {
    // Allow landing page to render with defaults if DB is not connected yet
  }

  return (
    <main className="bg-grid-dark flex min-h-screen flex-col text-white">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <GraduationCap size={22} />
          </div>
          <div>
            <p className="font-display text-lg font-bold leading-none tracking-tight">TAMS</p>
            <p className="mt-0.5 text-xs font-medium text-slate-400">{settings.schoolName}</p>
          </div>
        </div>
        <Link
          href={user ? (user.role === "TEACHER" ? "/portal" : "/dashboard") : "/login"}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
        >
          {user ? "Open Workspace" : "Staff Sign In"}
          <ArrowRight size={15} />
        </Link>
      </header>

      <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">
          Teacher Attendance System
        </p>

        <h1 className="font-display mt-4 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-6xl">
          Fast, verified check-in for every school day
        </h1>

        <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
          Identify at the attendance station with your personal QR card or live facial verification. Recorded instantly on the server with voice confirmation.
        </p>

        <div className="mt-10 grid w-full max-w-3xl gap-5 sm:grid-cols-2">
          <Link
            href="/station"
            className="group relative overflow-hidden rounded-3xl bg-white p-8 text-left text-slate-900 shadow-2xl transition duration-200 hover:-translate-y-1 hover:shadow-blue-500/10"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
              <ScanFace size={26} />
            </div>
            <h2 className="font-display mt-5 text-2xl font-bold text-slate-900">
              Attendance Station
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Open the kiosk to scan your QR badge or check in / out with face recognition.
            </p>
            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600">
              Launch station
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
            </span>
          </Link>

          <Link
            href={user ? (user.role === "TEACHER" ? "/portal" : "/dashboard") : "/login"}
            className="group rounded-3xl border border-white/15 bg-white/[0.06] p-8 text-left shadow-2xl backdrop-blur-md transition duration-200 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.1]"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-blue-300 ring-1 ring-white/15">
              <LayoutDashboard size={26} />
            </div>
            <h2 className="font-display mt-5 text-2xl font-bold text-white">
              {user ? "Staff Workspace" : "Administration & Portal"}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Live attendance analytics, teacher records, leave approvals, and exportable reports.
            </p>
            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-300">
              {user ? "Continue to workspace" : "Sign in to continue"}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <Clock size={13} className="text-blue-400" />
            Arrival deadline <strong className="font-mono text-slate-200">{settings.arrivalDeadline}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <Clock size={13} className="text-indigo-400" />
            Closing <strong className="font-mono text-slate-200">{settings.closingTime}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <ShieldCheck size={13} className="text-emerald-400" />
            Africa/Dar_es_Salaam
          </span>
        </div>
      </section>
    </main>
  );
}
