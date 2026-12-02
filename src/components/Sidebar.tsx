"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  CalendarCheck2,
  FileBarChart2,
  Settings,
  LogOut,
  ScanFace,
  UserRound,
  Bell,
  ScrollText,
  Palmtree,
  GraduationCap,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";

export default function Sidebar({ user, schoolName }: { user: SessionUser; schoolName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isAdmin = user.role === "ADMIN";
  const isHead = user.role === "HEADTEACHER";
  const isTeacher = user.role === "TEACHER";

  const links = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, show: isAdmin || isHead },
    { href: "/station", label: "Attendance Station", icon: ScanFace, show: true },
    { href: "/teachers", label: "Teachers", icon: Users, show: isAdmin },
    { href: "/attendance", label: "Attendance", icon: CalendarCheck2, show: isAdmin || isHead },
    { href: "/reports", label: "Reports", icon: FileBarChart2, show: isAdmin || isHead },
    { href: "/leave", label: isTeacher ? "My Leave" : "Leave Requests", icon: Palmtree, show: true },
    { href: "/portal", label: "My Portal", icon: UserRound, show: isTeacher },
    { href: "/notifications", label: "Notifications", icon: Bell, show: true },
    { href: "/audit", label: "Audit Logs", icon: ScrollText, show: isAdmin },
    { href: "/settings", label: "Settings", icon: Settings, show: isAdmin },
  ].filter((l) => l.show);

  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const navContent = (
    <div className="flex h-full flex-col bg-[#0B1120] text-slate-200">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link href="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-900/40">
            <GraduationCap size={22} />
          </div>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold leading-none tracking-tight text-white">
              TAMS
            </p>
            <p className="mt-1 max-w-[148px] truncate text-xs font-medium text-slate-400">
              {schoolName}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X size={20} />
        </button>
      </div>

      <div className="px-4 pt-5 pb-2">
        <p className="px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
          Workspace
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Primary navigation">
        {links.map((l) => {
          const active =
            pathname === l.href || (l.href !== "/" && pathname?.startsWith(`${l.href}/`));
          return (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-950/50"
                  : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
              }`}
            >
              <span className="flex items-center gap-3">
                <l.icon
                  size={18}
                  className={active ? "text-white" : "text-slate-400 group-hover:text-slate-200"}
                  aria-hidden="true"
                />
                {l.label}
              </span>
              {active && <ChevronRight size={14} className="text-blue-200" aria-hidden="true" />}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 bg-white/[0.02] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/30 to-indigo-500/30 text-xs font-bold text-blue-200 ring-1 ring-white/15">
            {initials || "U"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-[11px] font-medium text-slate-400">
              <span className="text-blue-300">{user.role}</span> · {user.email}
            </p>
          </div>
        </div>
        <form action="/api/auth/logout" method="post" className="mt-3.5">
          <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">
            <LogOut size={14} aria-hidden="true" /> Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <GraduationCap size={18} />
          </div>
          <div>
            <p className="font-display text-sm font-bold leading-none text-slate-900">TAMS</p>
            <p className="max-w-[180px] truncate text-[11px] text-slate-500">{schoolName}</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          <Menu size={20} />
        </button>
      </header>

      {/* Mobile slide-over drawer */}
      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-[85vw] shadow-2xl">{navContent}</div>
        </div>
      )}

      {/* Desktop sticky sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64 lg:shrink-0">
        {navContent}
      </aside>
    </>
  );
}
