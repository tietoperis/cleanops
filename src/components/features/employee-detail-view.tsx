"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarPlus, Mail, Pencil, Phone, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { KpiCard } from "@/components/shared/kpi-card";
import { EmptyState, PageHeader, SectionCard } from "@/components/shared/page-header";
import { AbsenceBadge, ActiveBadge, StatusBadge } from "@/components/shared/status-badge";
import { UtilizationBar } from "@/components/shared/utilization-bar";
import { absencesOn } from "@/domain/availability";
import {
  formatDateRangeFi,
  formatDateShortFi,
  formatHours,
  formatPercent,
  helsinkiToday,
  isoWeekNumber,
} from "@/domain/dates";
import { jobHours, weeklyHours } from "@/domain/hours";
import { employeeName, jobView, upcomingJobsForEmployee } from "@/domain/selectors";
import { useData } from "@/lib/data/data-provider";
import { AbsenceFormDialog } from "./absence-form-dialog";
import { EmployeeFormDialog } from "./employee-form-dialog";

export function EmployeeDetailView({ id }: { id: string }) {
  const { snapshot, api, run } = useData();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [absenceOpen, setAbsenceOpen] = useState(false);
  const employee = snapshot.employees.find((e) => e.id === id);
  const today = helsinkiToday();

  if (!employee) {
    return (
      <SectionCard title="Työntekijää ei löytynyt">
        <EmptyState title="Työntekijä on poistettu tai linkki on virheellinen." />
        <div className="px-5 pb-5">
          <Link href="/tyontekijat" className={buttonVariants({ variant: "outline" })}>
            Takaisin
          </Link>
        </div>
      </SectionCard>
    );
  }

  const hours = weeklyHours(snapshot, employee.id, today);
  const upcoming = upcomingJobsForEmployee(snapshot, employee.id, today);
  const absences = snapshot.absences
    .filter((a) => a.employeeId === employee.id)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  const absentToday = absencesOn(snapshot, employee.id, today)[0];

  return (
    <div>
      <Link
        href="/tyontekijat"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Työntekijät
      </Link>
      <PageHeader
        title={employeeName(employee)}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <ActiveBadge active={employee.isActive} />
            {absentToday && <AbsenceBadge type={absentToday.absenceType} />}
            <span className="inline-flex items-center gap-1">
              <Phone className="size-3.5" />
              {employee.phone || "–"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Mail className="size-3.5" />
              {employee.email || "–"}
            </span>
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setAbsenceOpen(true)}>
              <CalendarPlus className="size-4" /> Lisää poissaolo
            </Button>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> Muokkaa
            </Button>
            <Button variant="outline" className="text-rose-600" onClick={() => setDeleting(true)}>
              <Trash2 className="size-4" /> Poista
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <KpiCard
          label="Sopimustunnit / vko"
          value={formatHours(hours.contractHours)}
          icon={<span className="text-xs font-bold">h</span>}
        />
        <KpiCard
          label="Suunnitellut tunnit"
          value={formatHours(hours.plannedHours)}
          tone="info"
          icon={<span className="text-xs font-bold">S</span>}
          sub="Suunniteltu + työn alla"
        />
        <KpiCard
          label="Valmiit tunnit"
          value={formatHours(hours.completedHours)}
          tone="success"
          icon={<span className="text-xs font-bold">V</span>}
        />
        <KpiCard
          label="Tunnit yhteensä"
          value={formatHours(hours.totalHours)}
          icon={<span className="text-xs font-bold">Σ</span>}
          sub={`vko ${isoWeekNumber(today)}`}
        />
        <KpiCard
          label="Käyttöaste"
          value={formatPercent(hours.utilization)}
          tone={hours.utilization >= 100 ? "danger" : hours.utilization >= 85 ? "warning" : "success"}
          icon={<span className="text-xs font-bold">%</span>}
          sub={
            <UtilizationBar
              hours={hours.totalHours}
              contract={hours.contractHours}
              percent={hours.utilization}
              compact
              className="mt-2"
            />
          }
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <SectionCard title="Tulevat keikat" count={upcoming.length} className="lg:col-span-2">
          {upcoming.length === 0 ? (
            <EmptyState title="Ei tulevia keikkoja" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Päivä</TableHead>
                  <TableHead>Aika</TableHead>
                  <TableHead>Kohde</TableHead>
                  <TableHead className="text-right">Tunnit</TableHead>
                  <TableHead className="pr-5">Tila</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {upcoming.map((j) => {
                  const v = jobView(snapshot, j);
                  return (
                    <TableRow key={j.id}>
                      <TableCell className="tabular pl-5">{formatDateShortFi(j.date)}</TableCell>
                      <TableCell className="tabular">
                        {j.startTime}–{j.endTime}
                      </TableCell>
                      <TableCell>
                        <Link href={`/keikat/${j.id}`} className="font-medium hover:underline">
                          {v.site?.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">{v.customer?.name}</div>
                      </TableCell>
                      <TableCell className="tabular text-right">{formatHours(jobHours(j))}</TableCell>
                      <TableCell className="pr-5">
                        <StatusBadge status={j.status} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </SectionCard>

        <div className="flex flex-col gap-6">
          <SectionCard title="Osaaminen" bodyClassName="flex flex-wrap gap-1.5 p-5">
            {employee.skills.length ? (
              employee.skills.map((s) => (
                <span key={s} className="rounded-md bg-muted px-2 py-1 text-xs">
                  {s}
                </span>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">–</span>
            )}
          </SectionCard>
          <SectionCard title="Poissaolot" count={absences.length}>
            {absences.length === 0 ? (
              <EmptyState title="Ei poissaoloja" />
            ) : (
              <ul className="divide-y">
                {absences.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <span className="tabular text-sm">{formatDateRangeFi(a.startDate, a.endDate)}</span>
                    <AbsenceBadge type={a.absenceType} />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      <EmployeeFormDialog open={editing} onOpenChange={setEditing} employee={employee} />
      <AbsenceFormDialog open={absenceOpen} onOpenChange={setAbsenceOpen} defaultEmployeeId={employee.id} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Poistetaanko työntekijä?"
        description="Työntekijä ja hänen poissaolonsa poistetaan pysyvästi. Työntekijää, jolla on keikkoja, ei voi poistaa."
        confirmLabel="Poista työntekijä"
        onConfirm={async () => {
          const res = await run(() => api.deleteEmployee(employee.id), "Työntekijä poistettu.");
          if (res.ok) router.push("/tyontekijat");
        }}
      />
    </div>
  );
}
