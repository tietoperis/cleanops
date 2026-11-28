"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState, PageHeader, SectionCard } from "@/components/shared/page-header";
import { SimpleSelect } from "@/components/shared/simple-select";
import { AbsenceBadge } from "@/components/shared/status-badge";
import { findAbsenceConflicts } from "@/domain/availability";
import { formatDateFi, formatDateRangeFi, helsinkiToday } from "@/domain/dates";
import { employeeName, jobView } from "@/domain/selectors";
import type { Absence } from "@/domain/types";
import { useData } from "@/lib/data/data-provider";
import { AbsenceFormDialog } from "./absence-form-dialog";
import { AssignSelect } from "./assign-select";
import { JobSummary } from "./job-summary";

type Range = "current" | "all" | "past";

export function AbsencesView() {
  const { snapshot, api, run } = useData();
  const [range, setRange] = useState<Range>("current");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Absence | null>(null);
  const [deleting, setDeleting] = useState<Absence | null>(null);
  const today = helsinkiToday();

  const conflicts = useMemo(() => findAbsenceConflicts(snapshot), [snapshot]);
  const rows = useMemo(
    () =>
      snapshot.absences
        .filter((a) => (range === "current" ? a.endDate >= today : range === "past" ? a.endDate < today : true))
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [snapshot, range, today],
  );

  const status = (a: Absence) =>
    a.startDate <= today && a.endDate >= today ? "Käynnissä" : a.startDate > today ? "Tuleva" : "Päättynyt";

  return (
    <div>
      <PageHeader
        title="Poissaolot"
        description="Poissaoleva työntekijä ei näy uusien keikkojen jakovaihtoehdoissa. Olemassa olevat keikat ratkaistaan käsin."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            data-testid="new-absence"
          >
            <Plus className="size-4" /> Uusi poissaolo
          </Button>
        }
      />

      <SectionCard
        className={conflicts.length ? "mb-6 border-amber-200" : "mb-6"}
        title="Ratkaisua vaativat keikat"
        count={conflicts.length}
        icon={
          conflicts.length ? (
            <AlertTriangle className="size-5 text-amber-600" />
          ) : (
            <CheckCircle2 className="size-5 text-emerald-600" />
          )
        }
        description="Jaetut keikat, jotka osuvat työntekijän poissaolon ajalle. Keikkoja ei poisteta eikä siirretä automaattisesti."
      >
        {conflicts.length === 0 ? (
          <EmptyState title="Ei ristiriitoja" description="Yksikään jaettu keikka ei osu poissaolon ajalle." />
        ) : (
          <ul className="divide-y" data-testid="absence-conflicts">
            {conflicts.map(({ job, employee, absence }) => (
              <li
                key={job.id + absence.id}
                className="grid gap-3 px-5 py-4 lg:grid-cols-[1fr_minmax(280px,380px)] lg:items-center"
              >
                <div>
                  <JobSummary view={jobView(snapshot, job)} showDate />
                  <p className="mt-1 flex items-center gap-2 text-xs font-medium text-amber-700">
                    {employeeName(employee)} · <AbsenceBadge type={absence.absenceType} />{" "}
                    {formatDateRangeFi(absence.startDate, absence.endDate)}
                  </p>
                </div>
                <AssignSelect job={job} />
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Poissaololista"
        count={rows.length}
        actions={
          <SimpleSelect
            value={range}
            onChange={(v) => setRange(v as Range)}
            className="w-48"
            aria-label="Aikaväli"
            options={[
              { value: "current", label: "Käynnissä & tulevat" },
              { value: "past", label: "Päättyneet" },
              { value: "all", label: "Kaikki" },
            ]}
          />
        }
      >
        {rows.length === 0 ? (
          <EmptyState title="Ei poissaoloja" />
        ) : (
          <div className="overflow-x-auto">
            <Table data-testid="absences-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Työntekijä</TableHead>
                  <TableHead>Tyyppi</TableHead>
                  <TableHead>Ajanjakso</TableHead>
                  <TableHead>Tila</TableHead>
                  <TableHead>Lisätiedot</TableHead>
                  <TableHead>Vaikutus</TableHead>
                  <TableHead className="pr-5 text-right">Toiminnot</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((a) => {
                  const employee = snapshot.employees.find((e) => e.id === a.employeeId);
                  const affected = conflicts.filter((c) => c.absence.id === a.id).length;
                  const days = Math.round((Date.parse(a.endDate) - Date.parse(a.startDate)) / 86400000) + 1;
                  return (
                    <TableRow key={a.id}>
                      <TableCell className="pl-5 font-medium">
                        <Link href={`/tyontekijat/${a.employeeId}`} className="hover:underline">
                          {employeeName(employee)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <AbsenceBadge type={a.absenceType} />
                      </TableCell>
                      <TableCell className="tabular text-sm">
                        {formatDateRangeFi(a.startDate, a.endDate)}
                        <div className="text-xs text-muted-foreground">{days} pv</div>
                      </TableCell>
                      <TableCell className="text-sm">{status(a)}</TableCell>
                      <TableCell className="max-w-[240px] truncate text-sm text-muted-foreground">
                        {a.notes || "–"}
                      </TableCell>
                      <TableCell>
                        {affected ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                            <AlertTriangle className="size-3.5" /> {affected} keikkaa
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Ei ristiriitoja</span>
                        )}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Muokkaa"
                          onClick={() => {
                            setEditing(a);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button variant="ghost" size="icon-sm" aria-label="Poista" onClick={() => setDeleting(a)}>
                          <Trash2 className="size-4 text-rose-600" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>

      <AbsenceFormDialog open={formOpen} onOpenChange={setFormOpen} absence={editing} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Poistetaanko poissaolo?"
        description={
          deleting &&
          `${employeeName(snapshot.employees.find((e) => e.id === deleting.employeeId))}: ${formatDateFi(deleting.startDate)} – ${formatDateFi(deleting.endDate)}. Työntekijä tulee jälleen käytettäväksi tälle ajalle.`
        }
        confirmLabel="Poista poissaolo"
        onConfirm={async () => {
          if (deleting) await run(() => api.deleteAbsence(deleting.id), "Poissaolo poistettu.");
        }}
      />
    </div>
  );
}
