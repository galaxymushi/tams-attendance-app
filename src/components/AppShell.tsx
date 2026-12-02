"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2 } from "lucide-react";
import Sidebar from "./Sidebar";
import type { SessionUser } from "@/lib/auth";

export default function AppShell({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [schoolName, setSchoolName] = useState("TAMS School");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const me = await fetch("/api/auth/me").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (!me) { router.push("/login"); return; }
      if (roles && !roles.includes(me.role)) { router.push(me.role === "TEACHER" ? "/portal" : "/dashboard"); return; }
      setUser(me);
      const s = await fetch("/api/settings").then((r) => r.json()).catch(() => null);
      if (s?.schoolName) setSchoolName(s.schoolName);
      setReady(true);
    })();
  }, [router, roles]);

  if (!ready || !user) {
    return (
      <div className="bg-canvas-light flex min-h-screen flex-col items-center justify-center gap-3 text-slate-500">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
          <GraduationCap size={24} />
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <Loader2 size={16} className="animate-spin text-blue-600" />
          Loading workspace…
        </div>
      </div>
    );
  }

  return (
    <div className="bg-canvas-light flex min-h-screen flex-col lg:flex-row">
      <Sidebar user={user} schoolName={schoolName} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
