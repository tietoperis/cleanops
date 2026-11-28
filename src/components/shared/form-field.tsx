import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function FormField({
  label,
  htmlFor,
  children,
  hint,
  className,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-xs font-medium text-slate-700">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Toggleable chips for multi-select of skills. */
export function SkillPicker({
  value,
  onChange,
  options,
  id,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  options: readonly string[];
  id?: string;
}) {
  const all = [...new Set([...options, ...value])];
  return (
    <div id={id} className="flex flex-wrap gap-1.5">
      {all.map((skill) => {
        const on = value.includes(skill);
        return (
          <button
            key={skill}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((s) => s !== skill) : [...value, skill])}
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-colors",
              on
                ? "bg-primary text-primary-foreground ring-primary"
                : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50",
            )}
          >
            {skill}
          </button>
        );
      })}
    </div>
  );
}
