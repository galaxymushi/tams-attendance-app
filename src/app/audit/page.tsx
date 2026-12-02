import AppShell from "@/components/AppShell";
import { Card, PageHeader, EmptyState } from "@/components/ui";
import { ScrollText } from "lucide-react";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { desc } from "drizzle-orm";
import { fmtDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(200);
  return (
    <AppShell roles={["ADMIN"]}>
      <PageHeader
        title="Audit Logs"
        description="Immutable trail of logins, attendance events, QR/biometric actions, and settings changes."
      />
      <Card className="p-5">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-3">Time</th>
                  <th className="px-2 py-3">User</th>
                  <th className="px-2 py-3">Action</th>
                  <th className="px-2 py-3">Details</th>
                  <th className="py-3 pl-2 text-right">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="transition hover:bg-slate-50/80">
                    <td className="py-3 pr-3 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {fmtDateTime(r.createdAt)}
                    </td>
                    <td className="px-2 py-3 text-slate-700">{r.userEmail || "station"}</td>
                    <td className="px-2 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                        {r.action}
                      </span>
                    </td>
                    <td className="max-w-[340px] truncate px-2 py-3 text-slate-600">{r.details}</td>
                    <td className="py-3 pl-2 text-right font-mono text-xs text-slate-400">
                      {r.ipAddress || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<ScrollText size={22} />} title="No audit entries yet" description="Security and attendance events will be recorded here." />
        )}
      </Card>
    </AppShell>
  );
}
