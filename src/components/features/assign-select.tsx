"use client";
/**
 * Employee assignment selector – the core scheduling control.
 * Lists ONLY eligible employees, ranked by weekly contract utilization
 * (lowest first). Used on the dashboard, scheduling page and job details.
 */
import { useState } from "react";
import { Info, Loader2, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SimpleSelect } from "@/components/shared/simple-select";
import { evaluateAllEmployees, INELIGIBILITY_LABELS, rankEligibleEmployees } from "@/domain/availability";
import { formatHours, formatPercent } from "@/domain/dates";
import { assigneeIds } from "@/domain/hours";
import { employeeName } from "@/domain/selectors";
import type { Job } from "@/domain/types";
import { useData } from "@/lib/data/data-provider";
import { cn } from "@/lib/utils";

export function employeeOptionLabel(name: string, hours: number, contract: number, utilization: number) {
  return `${name} – ${formatHours(hours)} / ${formatHours(contract)} – ${formatPercent(utilization)}`;
}

export function AssignSelect({
  job,
  className,
  showRemove = true,
  onAssigned,
}: {
  job: Job;
  className?: string;
  showRemove?: boolean;
  onAssigned?: () => void;
}) {
  const { snapshot, api, run } = useData();
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const currentId = assigneeIds(snapshot, job.id)[0] ?? null;
  const current = snapshot.employees.find((e) => e.id === currentId);
  const locked = job.status === "COMPLETED" || job.status === "CANCELLED";

  const ranked = rankEligibleEmployees(snapshot, job);
  const ineligible = evaluateAllEmployees(snapshot, job).filter(
    (r) => !r.eligible && r.employee.id !== currentId && !r.reasons.includes("INACTIVE"),
  );

  const options = ranked
    .filter((r) => r.employee.id !== currentId)
    .map((r, i) => ({
      value: r.employee.id,
      label: employeeOptionLabel(
        employeeName(r.employee),
        r.hours.totalHours,
        r.hours.contractHours,
        r.hours.utilization,
      ),
      hint: i === 0 ? "Suositus" : undefined,
    }));
  if (current) options.unshift({ value: current.id, label: `${employeeName(current)} (nykyinen)`, hint: undefined });

  const assign = async (employeeId: string) => {
    if (employeeId === currentId) return;
    setBusy(true);
    const employee = snapshot.employees.find((e) => e.id === employeeId);
    const res = await run(
      () => api.assignEmployee(job.id, employeeId),
      current
        ? `Keikka siirretty: ${employeeName(current)} → ${employeeName(employee)}`
        : `Keikka jaettu: ${employeeName(employee)}`,
    );
    setBusy(false);
    if (res.ok) onAssigned?.();
  };

  const remove = async () => {
    setBusy(true);
    await run(() => api.unassignEmployee(job.id), "Työntekijän jako poistettu.");
    setBusy(false);
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative min-w-0 flex-1">
        <SimpleSelect
          value={currentId}
          onChange={assign}
          options={options}
          disabled={busy || locked || (options.length === 0 && !current)}
          placeholder={ranked.length ? `Valitse työntekijä (${ranked.length} vapaana)` : "Ei vapaita työntekijöitä"}
          aria-label="Jaa työntekijälle"
          data-testid={`assign-${job.id}`}
        />
        {busy && <Loader2 className="absolute top-2 right-8 size-4 animate-spin text-muted-foreground" />}
      </div>

      {ineligible.length > 0 && !locked && (
        <Popover>
          <PopoverTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Miksi työntekijöitä puuttuu?" />}>
            <Info className="size-4 text-muted-foreground" />
          </PopoverTrigger>
          <PopoverContent className="w-80" align="end">
            <p className="mb-2 text-xs font-semibold">Ei käytettävissä ({ineligible.length})</p>
            <ul className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
              {ineligible.map((r) => (
                <li key={r.employee.id} className="flex flex-col">
                  <span className="font-medium">{employeeName(r.employee)}</span>
                  <span className="text-muted-foreground">
                    {r.reasons.map((x) => INELIGIBILITY_LABELS[x]).join(" · ")}
                    {r.missingSkills.length > 0 && ` (${r.missingSkills.join(", ")})`}
                  </span>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}

      {showRemove && current && !locked && (
        <>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Poista jako"
            title="Poista jako"
            onClick={() => setConfirmRemove(true)}
            disabled={busy}
          >
            <UserMinus className="size-4 text-rose-600" />
          </Button>
          <ConfirmDialog
            open={confirmRemove}
            onOpenChange={setConfirmRemove}
            title="Poistetaanko työntekijän jako?"
            description={`${employeeName(current)} poistetaan keikalta ja keikka palaa jakamattomiin.`}
            confirmLabel="Poista jako"
            onConfirm={remove}
          />
        </>
      )}
    </div>
  );
}
