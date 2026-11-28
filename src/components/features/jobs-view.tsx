"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ClipboardList, Eye, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormField } from "@/components/shared/form-field";
import { EmptyState, PageHeader, SectionCard } from "@/components/shared/page-header";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDateShortFi, formatHours } from "@/domain/dates";
import { assigneeIds } from "@/domain/hours";
import { JOB_STATUS_LABELS } from "@/domain/labels";
import { employeeName, jobView, sortJobs } from "@/domain/selectors";
import { JOB_STATUSES, type Job } from "@/domain/types";
import { useData } from "@/lib/data/data-provider";
import { JobFormDialog } from "./job-form-dialog";

const ALL = "__all__";
const NONE = "__none__";

export function JobsView() {
  const { snapshot, api, run } = useData();
  const [date, setDate] = useState("");
  const [status, setStatus] = useState(ALL);
  const [customer, setCustomer] = useState(ALL);
  const [employee, setEmployee] = useState(ALL);
  const [editing, setEditing] = useState<Job | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Job | null>(null);

  const rows = useMemo(() => {
    return sortJobs(snapshot.jobs)
      .map((j) => jobView(snapshot, j))
      .filter((v) => {
        if (date && v.job.date !== date) return false;
        if (status !== ALL && v.job.status !== status) return false;
        if (customer !== ALL && v.customer?.id !== customer) return false;
        if (employee === NONE && v.employees.length > 0) return false;
        if (employee !== ALL && employee !== NONE && !v.employees.some((e) => e.id === employee)) return false;
        return true;
      });
  }, [snapshot, date, status, customer, employee]);

  const filtered = date || status !== ALL || customer !== ALL || employee !== ALL;

  return (
    <div>
      <PageHeader
        title="Keikat"
        description="Kaikki siivouskeikat. Suodata päivän, tilan, asiakkaan tai työntekijän mukaan."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            data-testid="new-job"
          >
            <Plus className="size-4" /> Uusi keikka
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 rounded-2xl border bg-card p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-[180px_1fr_1fr_1fr_auto] lg:items-end">
        <FormField label="Päivämäärä" htmlFor="f-date">
          <Input id="f-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-white" />
        </FormField>
        <FormField label="Tila">
          <SimpleSelect
            value={status}
            onChange={setStatus}
            aria-label="Suodata tilan mukaan"
            options={[
              { value: ALL, label: "Kaikki tilat" },
              ...JOB_STATUSES.map((s) => ({ value: s, label: JOB_STATUS_LABELS[s] })),
            ]}
          />
        </FormField>
        <FormField label="Asiakas">
          <SimpleSelect
            value={customer}
            onChange={setCustomer}
            aria-label="Suodata asiakkaan mukaan"
            options={[
              { value: ALL, label: "Kaikki asiakkaat" },
              ...snapshot.customers.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </FormField>
        <FormField label="Työntekijä">
          <SimpleSelect
            value={employee}
            onChange={setEmployee}
            aria-label="Suodata työntekijän mukaan"
            options={[
              { value: ALL, label: "Kaikki työntekijät" },
              { value: NONE, label: "Ei työntekijää" },
              ...snapshot.employees.map((e) => ({ value: e.id, label: employeeName(e) })),
            ]}
          />
        </FormField>
        <Button
          variant="ghost"
          disabled={!filtered}
          onClick={() => {
            setDate("");
            setStatus(ALL);
            setCustomer(ALL);
            setEmployee(ALL);
          }}
        >
          <X className="size-4" /> Tyhjennä
        </Button>
      </div>

      <SectionCard title="Keikkalista" count={rows.length}>
        {rows.length === 0 ? (
          <EmptyState icon={<ClipboardList className="size-5" />} title="Ei keikkoja valituilla suodattimilla" />
        ) : (
          <div className="overflow-x-auto">
            <Table data-testid="jobs-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Päivä & aika</TableHead>
                  <TableHead>Kohde</TableHead>
                  <TableHead>Asiakas</TableHead>
                  <TableHead>Työntekijä</TableHead>
                  <TableHead className="text-right">Kesto</TableHead>
                  <TableHead>Tila</TableHead>
                  <TableHead className="w-10 pr-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ job, site, customer: c, employees }) => (
                  <TableRow key={job.id} className="group">
                    <TableCell className="tabular pl-5">
                      <div className="font-medium">{formatDateShortFi(job.date)}</div>
                      <div className="text-xs text-muted-foreground">
                        {job.startTime}–{job.endTime}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <Link href={`/keikat/${job.id}`} className="font-medium hover:text-primary hover:underline">
                        {site?.name}
                      </Link>
                      <div className="truncate text-xs text-muted-foreground">{job.description}</div>
                    </TableCell>
                    <TableCell className="text-sm">{c?.name}</TableCell>
                    <TableCell className="text-sm">
                      {employees.length ? (
                        employees.map(employeeName).join(", ")
                      ) : (
                        <span className="text-muted-foreground">–</span>
                      )}
                    </TableCell>
                    <TableCell className="tabular text-right text-sm">
                      {formatHours(job.estimatedHours)}
                      {job.actualHours != null && (
                        <div className="text-xs text-muted-foreground">tot. {formatHours(job.actualHours)}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={job.status} />
                    </TableCell>
                    <TableCell className="pr-5">
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Toiminnot" />}>
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem render={<Link href={`/keikat/${job.id}`} />}>
                            <Eye className="size-4" /> Näytä tiedot
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setEditing(job);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="size-4" /> Muokkaa
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(job)}>
                            <Trash2 className="size-4" /> Poista
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>

      <JobFormDialog open={formOpen} onOpenChange={setFormOpen} job={editing} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Poistetaanko keikka?"
        description={
          deleting &&
          `${jobView(snapshot, deleting).site?.name}, ${formatDateShortFi(deleting.date)} ${deleting.startTime}–${deleting.endTime}${
            assigneeIds(snapshot, deleting.id).length ? " – myös työntekijän jako poistetaan" : ""
          }. Toimintoa ei voi perua.`
        }
        confirmLabel="Poista keikka"
        onConfirm={async () => {
          if (deleting) await run(() => api.deleteJob(deleting.id), "Keikka poistettu.");
        }}
      />
    </div>
  );
}
