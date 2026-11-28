import { formatHours, formatPercent } from "@/domain/dates";
import { cn } from "@/lib/utils";

export function utilizationTone(percent: number) {
  if (percent >= 100) return { bar: "bg-rose-500", text: "text-rose-700" };
  if (percent >= 85) return { bar: "bg-amber-500", text: "text-amber-700" };
  if (percent >= 50) return { bar: "bg-blue-600", text: "text-blue-700" };
  return { bar: "bg-emerald-500", text: "text-emerald-700" };
}

export function UtilizationBar({
  hours,
  contract,
  percent,
  compact = false,
  className,
}: {
  hours: number;
  contract: number;
  percent: number;
  compact?: boolean;
  className?: string;
}) {
  const tone = utilizationTone(percent);
  const width = Math.min(100, Number.isFinite(percent) ? percent : 100);
  return (
    <div className={cn("min-w-[120px]", className)}>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
        <span className="tabular text-muted-foreground">
          {formatHours(hours)} / {formatHours(contract)}
        </span>
        <span className={cn("tabular font-semibold", tone.text)}>{formatPercent(percent)}</span>
      </div>
      <div className={cn("w-full overflow-hidden rounded-full bg-slate-100", compact ? "h-1.5" : "h-2")}>
        <div
          className={cn("h-full rounded-full transition-all duration-500", tone.bar)}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
