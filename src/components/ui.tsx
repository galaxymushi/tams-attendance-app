import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_6px_18px_-6px_rgba(15,23,42,0.05)] ${className}`}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

type StatTone = "blue" | "emerald" | "amber" | "rose" | "indigo" | "slate";

const toneStyles: Record<StatTone, { iconBg: string; ring: string }> = {
  blue: { iconBg: "bg-blue-50 text-blue-700 ring-1 ring-blue-100", ring: "hover:border-blue-200" },
  emerald: { iconBg: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100", ring: "hover:border-emerald-200" },
  amber: { iconBg: "bg-amber-50 text-amber-700 ring-1 ring-amber-100", ring: "hover:border-amber-200" },
  rose: { iconBg: "bg-rose-50 text-rose-700 ring-1 ring-rose-100", ring: "hover:border-rose-200" },
  indigo: { iconBg: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100", ring: "hover:border-indigo-200" },
  slate: { iconBg: "bg-slate-100 text-slate-700 ring-1 ring-slate-200/80", ring: "hover:border-slate-300" },
};

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "blue",
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon?: ReactNode;
  tone?: StatTone;
}) {
  const t = toneStyles[tone];
  return (
    <Card className={`p-5 transition-colors duration-150 ${t.ring}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="font-display mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
          {sub && <p className="mt-1 text-xs font-medium text-slate-500">{sub}</p>}
        </div>
        {icon && (
          <div className={`shrink-0 rounded-xl p-2.5 ${t.iconBg}`} aria-hidden="true">
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { pill: string; dot: string }> = {
    PRESENT: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500" },
    LATE: { pill: "bg-amber-50 text-amber-800 ring-amber-600/20", dot: "bg-amber-500" },
    CHECKED_OUT: { pill: "bg-slate-100 text-slate-700 ring-slate-500/20", dot: "bg-slate-500" },
    ABSENT: { pill: "bg-rose-50 text-rose-800 ring-rose-600/20", dot: "bg-rose-500" },
    ON_LEAVE: { pill: "bg-violet-50 text-violet-800 ring-violet-600/20", dot: "bg-violet-500" },
    INCOMPLETE: { pill: "bg-orange-50 text-orange-800 ring-orange-600/20", dot: "bg-orange-500" },
    PENDING: { pill: "bg-amber-50 text-amber-800 ring-amber-600/20", dot: "bg-amber-500" },
    APPROVED: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500" },
    REJECTED: { pill: "bg-rose-50 text-rose-800 ring-rose-600/20", dot: "bg-rose-500" },
    ACTIVE: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500" },
    TERMINATED: { pill: "bg-slate-100 text-slate-600 ring-slate-400/30", dot: "bg-slate-400" },
  };
  const style = map[status] || {
    pill: "bg-slate-100 text-slate-700 ring-slate-500/20",
    dot: "bg-slate-400",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {status.replace("_", " ")}
    </span>
  );
}

export function Alert({
  variant = "info",
  children,
  className = "",
}: {
  variant?: "info" | "success" | "warning" | "error";
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    info: { box: "border-blue-200 bg-blue-50/90 text-blue-900", Icon: Info },
    success: { box: "border-emerald-200 bg-emerald-50/90 text-emerald-900", Icon: CheckCircle2 },
    warning: { box: "border-amber-200 bg-amber-50/90 text-amber-900", Icon: AlertTriangle },
    error: { box: "border-rose-200 bg-rose-50/90 text-rose-900", Icon: AlertCircle },
  }[variant];
  const Icon = styles.Icon;
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${styles.box} ${className}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Avatar({
  name,
  src,
  size = "md",
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
  const sz = {
    sm: "h-8 w-8 text-xs",
    md: "h-9 w-9 text-xs",
    lg: "h-14 w-14 text-base",
  }[size];

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${sz} shrink-0 rounded-full object-cover ring-2 ring-white shadow-xs`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${sz} inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 font-bold text-white ring-2 ring-white shadow-xs`}
    >
      {initials || "T"}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          {icon}
        </div>
      )}
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10";

export const labelCls =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500";

export const btnPrimary =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50";

export const btnSecondary =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50";

export const btnDanger =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50";
