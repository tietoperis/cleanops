import { ABSENCE_TYPE_LABELS, JOB_STATUS_LABELS } from "@/domain/labels";
import type { AbsenceType, JobStatus } from "@/domain/types";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<JobStatus, string> = {
  UNASSIGNED: "bg-amber-50 text-amber-800 ring-amber-200",
  PLANNED: "bg-blue-50 text-blue-800 ring-blue-200",
  IN_PROGRESS: "bg-cyan-50 text-cyan-800 ring-cyan-200",
  COMPLETED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  CANCELLED: "bg-slate-100 text-slate-600 ring-slate-200 line-through decoration-slate-400",
};
const DOT: Record<JobStatus, string> = {
  UNASSIGNED: "bg-amber-500",
  PLANNED: "bg-blue-500",
  IN_PROGRESS: "bg-cyan-500 animate-pulse",
  COMPLETED: "bg-emerald-500",
  CANCELLED: "bg-slate-400",
};

export function StatusBadge({ status, className }: { status: JobStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        STATUS_STYLES[status],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOT[status])} />
      {JOB_STATUS_LABELS[status]}
    </span>
  );
}

const ABSENCE_STYLES: Record<AbsenceType, string> = {
  SICK_LEAVE: "bg-rose-50 text-rose-800 ring-rose-200",
  ANNUAL_LEAVE: "bg-violet-50 text-violet-800 ring-violet-200",
  OTHER: "bg-slate-100 text-slate-700 ring-slate-200",
};

export function AbsenceBadge({ type }: { type: AbsenceType }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        ABSENCE_STYLES[type],
      )}
    >
      {ABSENCE_TYPE_LABELS[type]}
    </span>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        active ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-slate-200",
      )}
    >
      <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-500" : "bg-slate-400")} />
      {active ? "Aktiivinen" : "Ei aktiivinen"}
    </span>
  );
}
