"use client";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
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
import { FormField, SkillPicker } from "@/components/shared/form-field";
import { SimpleSelect } from "@/components/shared/simple-select";
import { rankEligibleEmployees } from "@/domain/availability";
import { helsinkiToday, isValidDate, isValidTime, spanHours } from "@/domain/dates";
import { assigneeIds } from "@/domain/hours";
import { JOB_STATUS_LABELS, SKILL_OPTIONS } from "@/domain/labels";
import { employeeName } from "@/domain/selectors";
import { JOB_STATUSES, type Job, type JobInput } from "@/domain/types";
import { useData } from "@/lib/data/data-provider";
import { employeeOptionLabel } from "./assign-select";
import { SiteFormDialog } from "./site-form-dialog";

const NONE = "__none__";
const num = (s: string) => (s.trim() === "" ? NaN : Number(s.replace(",", ".")));
const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job?: Job | null;
  defaultDate?: string;
  onSaved?: (job: Job) => void;
};

export function JobFormDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        {props.open && <JobForm key={props.job?.id ?? "new"} {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function JobForm({ onOpenChange, job, defaultDate, onSaved }: Props) {
  const { snapshot, api, run } = useData();
  const [initial] = useState<JobInput>(() =>
    job
      ? {
          siteId: job.siteId,
          date: job.date,
          startTime: job.startTime,
          endTime: job.endTime,
          estimatedHours: job.estimatedHours,
          actualHours: job.actualHours,
          description: job.description,
          requiredSkills: job.requiredSkills,
          status: job.status,
          employeeId: assigneeIds(snapshot, job.id)[0] ?? null,
        }
      : blank(defaultDate),
  );
  const [form, setForm] = useState<JobInput>(initial);
  const [customerId, setCustomerId] = useState(
    () => snapshot.sites.find((s) => s.id === initial.siteId)?.customerId ?? snapshot.customers[0]?.id ?? "",
  );
  const [hoursText, setHoursText] = useState(fmt(initial.estimatedHours));
  const [actualText, setActualText] = useState(initial.actualHours == null ? "" : fmt(initial.actualHours));
  const [hoursTouched, setHoursTouched] = useState(Boolean(job));
  const [siteDialog, setSiteDialog] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof JobInput>(k: K, v: JobInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  // Auto-fill estimated duration from the time span until edited manually.
  const setTime = (key: "startTime" | "endTime", value: string) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (!hoursTouched && isValidTime(next.startTime) && isValidTime(next.endTime)) {
      const span = spanHours(next.startTime, next.endTime);
      if (span > 0) setHoursText(fmt(span));
    }
  };

  const sites = snapshot.sites.filter((s) => s.customerId === customerId);
  const currentEmployeeId = job ? (assigneeIds(snapshot, job.id)[0] ?? null) : null;

  const ranked = useMemo(() => {
    if (!isValidDate(form.date) || !isValidTime(form.startTime) || !isValidTime(form.endTime)) return [];
    const est = num(hoursText);
    return rankEligibleEmployees(snapshot, {
      id: job?.id ?? "__draft__",
      date: form.date,
      startTime: form.startTime,
      endTime: form.endTime,
      requiredSkills: form.requiredSkills,
      status: "PLANNED",
      estimatedHours: Number.isFinite(est) ? est : spanHours(form.startTime, form.endTime),
      actualHours: null,
    });
  }, [snapshot, job, form.date, form.startTime, form.endTime, form.requiredSkills, hoursText]);

  const employeeOptions = [
    { value: NONE, label: "Ei työntekijää (jakamaton)" },
    ...ranked.map((r) => ({
      value: r.employee.id,
      label: employeeOptionLabel(
        employeeName(r.employee),
        r.hours.totalHours,
        r.hours.contractHours,
        r.hours.utilization,
      ),
    })),
  ];
  if (currentEmployeeId && !ranked.some((r) => r.employee.id === currentEmployeeId)) {
    const e = snapshot.employees.find((x) => x.id === currentEmployeeId);
    employeeOptions.splice(1, 0, {
      value: currentEmployeeId,
      label: `${employeeName(e)} (nykyinen – ei käytettävissä)`,
    });
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const input: JobInput = {
      ...form,
      estimatedHours: num(hoursText),
      actualHours: actualText.trim() === "" ? null : num(actualText),
    };
    const res = job
      ? await run(() => api.updateJob(job.id, input), "Keikka tallennettu.")
      : await run(() => api.createJob(input), "Keikka lisätty.");
    setSaving(false);
    if (res.ok) {
      onSaved?.(res.data);
      onOpenChange(false);
    }
  };

  return (
    <>
      <form onSubmit={submit} className="grid gap-4" data-testid="job-form">
        <DialogHeader>
          <DialogTitle>{job ? "Muokkaa keikkaa" : "Uusi keikka"}</DialogTitle>
          <DialogDescription>Aika ilmoitetaan Suomen aikaa (Europe/Helsinki).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Asiakas">
            <SimpleSelect
              value={customerId || null}
              aria-label="Asiakas"
              onChange={(v) => {
                setCustomerId(v);
                set("siteId", snapshot.sites.find((s) => s.customerId === v)?.id ?? "");
              }}
              options={snapshot.customers.map((c) => ({ value: c.id, label: c.name }))}
            />
          </FormField>
          <FormField label="Siivouskohde">
            <div className="flex gap-2">
              <SimpleSelect
                value={form.siteId || null}
                aria-label="Siivouskohde"
                onChange={(v) => set("siteId", v)}
                placeholder={sites.length ? "Valitse kohde" : "Ei kohteita"}
                options={sites.map((s) => ({ value: s.id, label: `${s.name} (${s.city})` }))}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                title="Uusi kohde"
                aria-label="Uusi kohde"
                onClick={() => setSiteDialog(true)}
              >
                <Plus className="size-4" />
              </Button>
            </div>
          </FormField>
          <FormField label="Päivämäärä" htmlFor="job-date">
            <Input id="job-date" type="date" required value={form.date} onChange={(e) => set("date", e.target.value)} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Alkaa" htmlFor="job-start">
              <Input
                id="job-start"
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setTime("startTime", e.target.value)}
              />
            </FormField>
            <FormField label="Päättyy" htmlFor="job-end">
              <Input
                id="job-end"
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setTime("endTime", e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Arvioitu kesto (h)" htmlFor="job-hours" hint="Oletuksena keikan aikaväli">
            <Input
              id="job-hours"
              inputMode="decimal"
              required
              value={hoursText}
              onChange={(e) => {
                setHoursTouched(true);
                setHoursText(e.target.value);
              }}
            />
          </FormField>
          <FormField
            label="Toteutunut kesto (h)"
            htmlFor="job-actual"
            hint="Käytetään tuntilaskennassa, kun keikka on valmis"
          >
            <Input
              id="job-actual"
              inputMode="decimal"
              value={actualText}
              onChange={(e) => setActualText(e.target.value)}
              placeholder="–"
            />
          </FormField>
          <FormField label="Tila">
            <SimpleSelect
              value={form.status}
              aria-label="Tila"
              onChange={(v) => set("status", v as JobInput["status"])}
              options={JOB_STATUSES.map((s) => ({ value: s, label: JOB_STATUS_LABELS[s] }))}
            />
          </FormField>
          <FormField label="Työntekijä" hint={`${ranked.length} käytettävissä, järjestetty käyttöasteen mukaan`}>
            <SimpleSelect
              value={form.employeeId ?? NONE}
              aria-label="Työntekijä"
              onChange={(v) => set("employeeId", v === NONE ? null : v)}
              options={employeeOptions}
            />
          </FormField>
          <FormField label="Kuvaus" htmlFor="job-desc" className="sm:col-span-2">
            <Textarea
              id="job-desc"
              rows={2}
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </FormField>
          <FormField label="Vaadittu osaaminen" className="sm:col-span-2">
            <SkillPicker
              value={form.requiredSkills}
              onChange={(v) => set("requiredSkills", v)}
              options={SKILL_OPTIONS}
            />
          </FormField>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Peruuta
          </Button>
          <Button type="submit" disabled={saving}>
            {job ? "Tallenna" : "Lisää keikka"}
          </Button>
        </DialogFooter>
      </form>
      <SiteFormDialog
        open={siteDialog}
        onOpenChange={setSiteDialog}
        defaultCustomerId={customerId}
        onCreated={(site) => {
          setCustomerId(site.customerId);
          set("siteId", site.id);
        }}
      />
    </>
  );
}

function blank(date?: string): JobInput {
  return {
    siteId: "",
    date: date ?? helsinkiToday(),
    startTime: "08:00",
    endTime: "12:00",
    estimatedHours: 4,
    actualHours: null,
    description: "",
    requiredSkills: [],
    status: "UNASSIGNED",
    employeeId: null,
  };
}
