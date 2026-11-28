"use client";
import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { SimpleSelect } from "@/components/shared/simple-select";
import { formatDateFi, helsinkiToday, isDateInRange } from "@/domain/dates";
import { jobsForEmployee } from "@/domain/hours";
import { ABSENCE_TYPE_LABELS } from "@/domain/labels";
import { employeeName, jobView } from "@/domain/selectors";
import { ABSENCE_TYPES, type Absence, type AbsenceInput } from "@/domain/types";
import { useData } from "@/lib/data/data-provider";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  absence?: Absence | null;
  defaultEmployeeId?: string;
};

export function AbsenceFormDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {props.open && <AbsenceForm key={props.absence?.id ?? "new"} {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function AbsenceForm({ onOpenChange, absence, defaultEmployeeId }: Props) {
  const { snapshot, api, run } = useData();
  const [form, setForm] = useState<AbsenceInput>(() => {
    const today = helsinkiToday();
    return absence
      ? {
          employeeId: absence.employeeId,
          absenceType: absence.absenceType,
          startDate: absence.startDate,
          endDate: absence.endDate,
          notes: absence.notes,
        }
      : { employeeId: defaultEmployeeId ?? "", absenceType: "SICK_LEAVE", startDate: today, endDate: today, notes: "" };
  });
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof AbsenceInput>(k: K, v: AbsenceInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  // Preview: open jobs that would conflict with this absence.
  const affected = useMemo(() => {
    if (!form.employeeId || !form.startDate || !form.endDate || form.endDate < form.startDate) return [];
    return jobsForEmployee(snapshot, form.employeeId).filter(
      (j) =>
        (j.status === "PLANNED" || j.status === "IN_PROGRESS") && isDateInRange(j.date, form.startDate, form.endDate),
    );
  }, [snapshot, form.employeeId, form.startDate, form.endDate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = absence
      ? await run(() => api.updateAbsence(absence.id, form), "Poissaolo tallennettu.")
      : await run(() => api.createAbsence(form), "Poissaolo lisätty.");
    setSaving(false);
    if (res.ok) onOpenChange(false);
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{absence ? "Muokkaa poissaoloa" : "Uusi poissaolo"}</DialogTitle>
        <DialogDescription>
          Poissaoleva työntekijä ei näy uusien keikkojen jakovaihtoehdoissa. Olemassa olevia keikkoja ei siirretä
          automaattisesti.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Työntekijä" className="sm:col-span-2">
          <SimpleSelect
            value={form.employeeId || null}
            onChange={(v) => set("employeeId", v)}
            placeholder="Valitse työntekijä"
            aria-label="Työntekijä"
            options={snapshot.employees.map((e) => ({ value: e.id, label: employeeName(e) }))}
          />
        </FormField>
        <FormField label="Poissaolon tyyppi" className="sm:col-span-2">
          <SimpleSelect
            value={form.absenceType}
            onChange={(v) => set("absenceType", v as AbsenceInput["absenceType"])}
            aria-label="Poissaolon tyyppi"
            options={ABSENCE_TYPES.map((t) => ({ value: t, label: ABSENCE_TYPE_LABELS[t] }))}
          />
        </FormField>
        <FormField label="Alkaa" htmlFor="abs-start">
          <Input
            id="abs-start"
            type="date"
            required
            value={form.startDate}
            onChange={(e) => set("startDate", e.target.value)}
          />
        </FormField>
        <FormField label="Päättyy" htmlFor="abs-end">
          <Input
            id="abs-end"
            type="date"
            required
            value={form.endDate}
            onChange={(e) => set("endDate", e.target.value)}
          />
        </FormField>
        <FormField label="Lisätiedot" htmlFor="abs-notes" className="sm:col-span-2">
          <Textarea id="abs-notes" rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
        </FormField>
      </div>
      {affected.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="mb-1 flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="size-4" /> {affected.length} jaettua keikkaa osuu poissaolon ajalle
          </p>
          <ul className="ml-6 list-disc">
            {affected.map((j) => (
              <li key={j.id}>
                {formatDateFi(j.date)} {j.startTime}–{j.endTime} · {jobView(snapshot, j).site?.name}
              </li>
            ))}
          </ul>
          <p className="mt-1">Keikat jäävät ennalleen – ratkaise ne manuaalisesti tallennuksen jälkeen.</p>
        </div>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Peruuta
        </Button>
        <Button type="submit" disabled={saving}>
          {absence ? "Tallenna" : "Lisää poissaolo"}
        </Button>
      </DialogFooter>
    </form>
  );
}
