"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDays, formatDateLongFi, helsinkiToday, isoWeekNumber, isValidDate } from "@/domain/dates";

export function DateNav({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const today = helsinkiToday();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center rounded-lg border bg-white shadow-xs">
        <Button variant="ghost" size="icon" aria-label="Edellinen päivä" onClick={() => onChange(addDays(value, -1))}>
          <ChevronLeft className="size-4" />
        </Button>
        <Input
          type="date"
          aria-label="Päivämäärä"
          data-testid="date-input"
          value={value}
          onChange={(e) => isValidDate(e.target.value) && onChange(e.target.value)}
          className="h-8 w-[150px] border-0 shadow-none focus-visible:ring-0"
        />
        <Button variant="ghost" size="icon" aria-label="Seuraava päivä" onClick={() => onChange(addDays(value, 1))}>
          <ChevronRight className="size-4" />
        </Button>
      </div>
      <Button
        variant={value === today ? "secondary" : "outline"}
        size="sm"
        className="h-9"
        onClick={() => onChange(today)}
      >
        Tänään
      </Button>
      <span className="text-sm text-muted-foreground">
        <span className="capitalize">{formatDateLongFi(value)}</span> · vko {isoWeekNumber(value)}
      </span>
    </div>
  );
}
