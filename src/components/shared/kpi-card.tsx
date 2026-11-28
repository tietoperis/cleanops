import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  icon,
  tone = "default",
  sub,
  testId,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  tone?: "default" | "warning" | "success" | "info" | "danger";
  sub?: React.ReactNode;
  testId?: string;
}) {
  const tones = {
    default: "bg-slate-100 text-slate-700",
    info: "bg-blue-50 text-blue-700",
    success: "bg-emerald-50 text-emerald-700",
    warning: "bg-amber-50 text-amber-700",
    danger: "bg-rose-50 text-rose-700",
  };
  return (
    <div
      data-testid={testId}
      className="rounded-2xl border bg-card p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.06)]"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className={cn("rounded-lg p-1.5", tones[tone])}>{icon}</div>
      </div>
      <p
        className="tabular mt-2 text-3xl font-semibold tracking-tight"
        data-testid={testId ? `${testId}-value` : undefined}
      >
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
