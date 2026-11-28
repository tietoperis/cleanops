"use client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  hint?: React.ReactNode;
  disabled?: boolean;
}

/** Thin wrapper around the shadcn/Base UI Select with a flat option list. */
export function SimpleSelect({
  value,
  onChange,
  options,
  placeholder = "Valitse…",
  disabled,
  className,
  id,
  "aria-label": ariaLabel,
  "data-testid": testId,
}: {
  value: string | null;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "data-testid"?: string;
}) {
  return (
    <Select
      items={options.map((o) => ({ value: o.value, label: o.label }))}
      value={value}
      onValueChange={(v) => v != null && onChange(String(v))}
      disabled={disabled}
    >
      <SelectTrigger id={id} aria-label={ariaLabel} data-testid={testId} className={cn("w-full bg-white", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-80">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
            {o.hint ? (
              <span className="flex w-full items-center justify-between gap-4">
                <span>{o.label}</span>
                <span className="text-xs text-muted-foreground">{o.hint}</span>
              </span>
            ) : (
              o.label
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
