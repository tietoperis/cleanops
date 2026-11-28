"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarCheck2,
  CalendarX2,
  Clock3,
  UserCheck,
  UserX,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DateNav } from "@/components/shared/date-nav";
import { KpiCard } from "@/components/shared/kpi-card";
import { EmptyState, PageHeader, SectionCard } from "@/components/shared/page-header";
import { AbsenceBadge, StatusBadge } from "@/components/shared/status-badge";
import { UtilizationBar } from "@/components/shared/utilization-bar";
import { findAbsenceConflicts } from "@/domain/availability";
import { formatDateFi, formatDateRangeFi, formatHours, helsinkiToday } from "@/domain/dates";
import { weeklyHours } from "@/domain/hours";
import { computeDashboard, employeeName, jobView } from "@/domain/selectors";
import { useData } from "@/lib/data/data-provider";
import { AssignSelect } from "./assign-select";
import { JobSummary } from "./job-summary";

export function DashboardView() {
  const { snapshot } = useData();
  const [date, setDate] = useState(helsinkiToday());
  const stats = useMemo(() => computeDashboard(snapshot, date), [snapshot, date]);
  const workload = useMemo(
    () =>
      snapshot.employees
        .filter((e) => e.isActive)
        .map((e) => ({ employee: e, hours: weeklyHours(snapshot, e.id, date) }))
        .sort((a, b) => a.hours.utilization - b.hours.utilization)
        .slice(0, 6),
    [snapshot, date],
  );
  const conflicts = useMemo(
    () => findAbsenceConflicts(snapshot).filter((c) => c.job.date >= helsinkiToday()),
    [snapshot],
  );

  return (
    <div>
      <PageHeader
        title="Päivän tilannekuva"
        description="Keikat, työvuorot ja poissaolot valitulle päivälle."
        actions={<DateNav value={date} onChange={setDate} />}
      />

      {conflicts.length > 0 && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <AlertTriangle className="size-5 shrink-0 text-amber-600" />
          <div className="flex-1 text-sm text-amber-900">
            <span className="font-semibold">{conflicts.length} keikkaa vaatii huomiota:</span> työntekijä on poissa,
            mutta keikka on edelleen jaettu hänelle (
            {conflicts.map((c) => `${employeeName(c.employee)} ${formatDateFi(c.job.date)}`).join(", ")}).
          </div>
          <Link
            href="/poissaolot"
            className={buttonVariants({ variant: "outline", size: "sm", className: "bg-white" })}
          >
            Ratkaise
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          testId="kpi-jobs"
          label="Päivän keikat"
          value={stats.totalJobs}
          icon={<Briefcase className="size-4" />}
          sub={stats.cancelledJobs ? `+ ${stats.cancelledJobs} peruttu` : "Peruttuja ei lasketa"}
        />
        <KpiCard
          testId="kpi-assigned"
          label="Jaetut keikat"
          value={stats.assignedJobs}
          tone="info"
          icon={<CalendarCheck2 className="size-4" />}
          sub={stats.totalJobs ? `${Math.round((stats.assignedJobs / stats.totalJobs) * 100)} % keikoista` : "–"}
        />
        <KpiCard
          testId="kpi-unassigned"
          label="Jakamattomat keikat"
          value={stats.unassignedJobs}
          tone={stats.unassignedJobs ? "warning" : "success"}
          icon={<CalendarX2 className="size-4" />}
          sub={stats.unassignedJobs ? "Odottaa jakoa" : "Kaikki jaettu"}
        />
        <KpiCard
          testId="kpi-onshift"
          label="Työvuorossa olevat"
          value={stats.employeesOnShift}
          tone="success"
          icon={<UserCheck className="size-4" />}
          sub="Työntekijää"
        />
        <KpiCard
          testId="kpi-absent"
          label="Poissaolot"
          value={stats.absentEmployees}
          tone={stats.absentEmployees ? "danger" : "default"}
          icon={<UserX className="size-4" />}
          sub="Työntekijää poissa"
        />
        <KpiCard
          testId="kpi-hours"
          label="Päivän suunnitellut työtunnit"
          value={formatHours(stats.plannedHours)}
          icon={<Clock3 className="size-4" />}
          sub="Jaetuilta keikoilta"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <SectionCard
          className="xl:col-span-3"
          title="Jakamattomat keikat"
          count={stats.unassigned.length}
          description="Työntekijät järjestetty viikon sopimustuntien käyttöasteen mukaan (pienin ensin)."
          actions={
            <Link href="/vuorosuunnittelu" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Vuorosuunnittelu <ArrowRight className="size-4" />
            </Link>
          }
        >
          {stats.unassigned.length === 0 ? (
            <EmptyState icon={<CalendarCheck2 className="size-5" />} title="Kaikki päivän keikat on jaettu" />
          ) : (
            <ul className="divide-y" data-testid="dashboard-unassigned">
              {stats.unassigned.map((job) => (
                <li
                  key={job.id}
                  className="grid gap-3 px-5 py-4 lg:grid-cols-[1fr_minmax(260px,340px)] lg:items-center"
                >
                  <JobSummary view={jobView(snapshot, job)} />
                  <AssignSelect job={job} showRemove={false} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <div className="flex flex-col gap-6 xl:col-span-2">
          <SectionCard
            title="Päivän poissaolot"
            count={stats.dayAbsences.length}
            actions={
              <Link href="/poissaolot" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Kaikki
              </Link>
            }
          >
            {stats.dayAbsences.length === 0 ? (
              <EmptyState icon={<UserX className="size-5" />} title="Ei poissaoloja" />
            ) : (
              <ul className="divide-y">
                {stats.dayAbsences.map(({ employee, absence }) => (
                  <li key={absence.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div>
                      <p className="text-sm font-medium">{employeeName(employee)}</p>
                      <p className="tabular text-xs text-muted-foreground">
                        {formatDateRangeFi(absence.startDate, absence.endDate)}
                      </p>
                    </div>
                    <AbsenceBadge type={absence.absenceType} />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
          <SectionCard
            title="Viikon käyttöaste"
            description="Pienin käyttöaste ensin – nämä työntekijät kannattaa kuormittaa ensin."
            actions={
              <Link href="/tyontekijat" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Kaikki
              </Link>
            }
          >
            <ul className="divide-y">
              {workload.map(({ employee, hours }) => (
                <li key={employee.id} className="px-5 py-2.5">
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
      </div>

      <div className="mt-6">
        <SectionCard title="Päivän työntekijät" count={stats.dayEmployees.length}>
          {stats.dayEmployees.length === 0 ? (
            <EmptyState icon={<UserCheck className="size-5" />} title="Ei jaettuja työvuoroja" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Työntekijä</TableHead>
                  <TableHead>Keikat</TableHead>
                  <TableHead className="text-right">Tunnit</TableHead>
                  <TableHead className="pr-5">Tila</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.dayEmployees.map((row) => (
                  <TableRow key={row.employee.id}>
                    <TableCell className="pl-5 align-top">
                      <Link href={`/tyontekijat/${row.employee.id}`} className="font-medium hover:underline">
                        {employeeName(row.employee)}
                      </Link>
                      <div className="text-xs text-muted-foreground">{row.jobs.length} keikkaa</div>
                    </TableCell>
                    <TableCell className="align-top">
                      <ul className="space-y-0.5 text-xs">
                        {row.jobs.map((j) => {
                          const v = jobView(snapshot, j);
                          return (
                            <li key={j.id} className="tabular">
                              <Link href={`/keikat/${j.id}`} className="hover:underline">
                                {j.startTime}–{j.endTime} <span className="text-muted-foreground">{v.site?.name}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </TableCell>
                    <TableCell className="tabular text-right align-top">{formatHours(row.hours)}</TableCell>
                    <TableCell className="pr-5 align-top">
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
