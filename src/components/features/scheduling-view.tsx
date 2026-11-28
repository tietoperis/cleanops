"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarCheck2, CalendarRange, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateNav } from "@/components/shared/date-nav";
import { EmptyState, PageHeader, SectionCard } from "@/components/shared/page-header";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StatusBadge } from "@/components/shared/status-badge";
import { UtilizationBar } from "@/components/shared/utilization-bar";
import { findAbsenceConflicts } from "@/domain/availability";
import { formatDateFi, formatDateShortFi, helsinkiToday, isoWeekNumber, weekRange } from "@/domain/dates";
import { assigneeIds, weeklyHours } from "@/domain/hours";
import { employeeName, jobView, sortJobs, unassignedJobs } from "@/domain/selectors";
import { useData } from "@/lib/data/data-provider";
import { AssignSelect } from "./assign-select";
import { JobFormDialog } from "./job-form-dialog";
import { JobSummary } from "./job-summary";

type Scope = "day" | "week" | "upcoming";

export function SchedulingView() {
  const { snapshot } = useData();
  const [date, setDate] = useState(helsinkiToday());
  const [scope, setScope] = useState<Scope>("day");
  const [newJob, setNewJob] = useState(false);
  const week = weekRange(date);

  const inScope = (d: string) =>
    scope === "day" ? d === date : scope === "week" ? d >= week.start && d <= week.end : d >= helsinkiToday();

  const unassigned = useMemo(
    () => unassignedJobs(snapshot).filter((j) => inScope(j.date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot, date, scope],
  );
  const assigned = useMemo(
    () =>
      sortJobs(
        snapshot.jobs.filter(
          (j) =>
            inScope(j.date) &&
            (j.status === "PLANNED" || j.status === "IN_PROGRESS") &&
            assigneeIds(snapshot, j.id).length > 0,
        ),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot, date, scope],
  );
  const conflicts = useMemo(
    () => findAbsenceConflicts(snapshot).filter((c) => c.job.date >= helsinkiToday()),
    [snapshot],
  );

  const workload = useMemo(
    () =>
      snapshot.employees
        .filter((e) => e.isActive)
        .map((e) => ({ employee: e, hours: weeklyHours(snapshot, e.id, date) }))
        .sort((a, b) => a.hours.utilization - b.hours.utilization),
    [snapshot, date],
  );

  return (
    <div>
      <PageHeader
        title="Vuorosuunnittelu"
        description="Jaa jakamattomat keikat vapaille työntekijöille. Pienimmän käyttöasteen työntekijät näytetään ensin."
        actions={
          <>
            <DateNav value={date} onChange={setDate} />
            <SimpleSelect
              value={scope}
              onChange={(v) => setScope(v as Scope)}
              className="h-9 w-44"
              aria-label="Näkymä"
              options={[
                { value: "day", label: "Valittu päivä" },
                { value: "week", label: `Viikko ${isoWeekNumber(date)}` },
                { value: "upcoming", label: "Kaikki tulevat" },
              ]}
            />
            <Button onClick={() => setNewJob(true)}>
              <Plus className="size-4" /> Uusi keikka
            </Button>
          </>
        }
      />

      {conflicts.length > 0 && (
        <SectionCard
          className="mb-6 border-amber-200"
          title="Poissaolojen aiheuttamat ristiriidat"
          icon={<AlertTriangle className="size-5 text-amber-600" />}
          count={conflicts.length}
          description="Työntekijä on poissa, mutta keikka on jaettu hänelle. Valitse uusi työntekijä tai poista jako."
        >
          <ul className="divide-y" data-testid="conflicts">
            {conflicts.map(({ job, employee, absence }) => (
              <li
                key={job.id + absence.id}
                className="grid gap-3 px-5 py-4 lg:grid-cols-[1fr_minmax(280px,380px)] lg:items-center"
              >
                <div>
                  <JobSummary view={jobView(snapshot, job)} showDate />
                  <p className="mt-1 text-xs font-medium text-amber-700">
                    {employeeName(employee)} poissa {formatDateFi(absence.startDate)}–{formatDateFi(absence.endDate)}
                  </p>
                </div>
                <AssignSelect job={job} />
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          <SectionCard
            title="Jakamattomat keikat"
            count={unassigned.length}
            icon={<CalendarRange className="size-5" />}
            description="Pudotusvalikossa vain käytettävissä olevat työntekijät: aktiivinen, ei poissa, ei päällekkäistä keikkaa, riittävästi tunteja ja vaadittu osaaminen."
          >
            {unassigned.length === 0 ? (
              <EmptyState
                icon={<CalendarCheck2 className="size-5" />}
                title="Ei jakamattomia keikkoja"
                description="Kaikki valitun ajanjakson keikat on jaettu."
              />
            ) : (
              <ul className="divide-y" data-testid="unassigned-list">
                {unassigned.map((job) => (
                  <li
                    key={job.id}
                    data-testid="unassigned-job"
                    className="grid gap-3 px-5 py-4 lg:grid-cols-[1fr_minmax(280px,380px)] lg:items-center"
                  >
                    <JobSummary view={jobView(snapshot, job)} showDate={scope !== "day"} />
                    <AssignSelect job={job} showRemove={false} />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="Jaetut keikat"
            count={assigned.length}
            description="Vaihda työntekijää tai poista jako. Muutokset päivittävät tunnit ja käyttöasteet heti."
          >
            {assigned.length === 0 ? (
              <EmptyState title="Ei jaettuja keikkoja valitulla ajanjaksolla" />
            ) : (
              <ul className="divide-y" data-testid="assigned-list">
                {assigned.map((job) => (
                  <li
                    key={job.id}
                    className="grid gap-3 px-5 py-4 lg:grid-cols-[1fr_auto_minmax(280px,380px)] lg:items-center"
                  >
                    <JobSummary view={jobView(snapshot, job)} showDate={scope !== "day"} />
                    <StatusBadge status={job.status} />
                    <AssignSelect job={job} />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <SectionCard
          className="h-fit xl:sticky xl:top-24"
          title={`Viikon käyttöaste · vko ${isoWeekNumber(date)}`}
          description={`${formatDateShortFi(week.start)} – ${formatDateShortFi(week.end)} · suunnitellut + valmiit keikat`}
        >
          <ul className="divide-y" data-testid="workload">
            {workload.map(({ employee, hours }) => (
              <li key={employee.id} className="px-5 py-3">
                <Link href={`/tyontekijat/${employee.id}`} className="mb-1 block text-sm font-medium hover:underline">
                  {employeeName(employee)}
                </Link>
                <UtilizationBar
                  hours={hours.totalHours}
                  contract={hours.contractHours}
                  percent={hours.utilization}
                  compact
                />
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <JobFormDialog open={newJob} onOpenChange={setNewJob} defaultDate={date} />
    </div>
  );
}
