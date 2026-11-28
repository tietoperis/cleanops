"use client";
import { useState } from "react";
import Link from "next/link";
import { Eye, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { EmptyState, PageHeader, SectionCard } from "@/components/shared/page-header";
import { AbsenceBadge, ActiveBadge } from "@/components/shared/status-badge";
import { UtilizationBar } from "@/components/shared/utilization-bar";
import { absencesOn } from "@/domain/availability";
import { formatDateShortFi, formatHours, helsinkiToday, isoWeekNumber, weekRange } from "@/domain/dates";
import { weeklyHours } from "@/domain/hours";
import { employeeName } from "@/domain/selectors";
import type { Employee } from "@/domain/types";
import { useData } from "@/lib/data/data-provider";
import { EmployeeFormDialog } from "./employee-form-dialog";

export function EmployeesView() {
  const { snapshot, api, run } = useData();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Employee | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const today = helsinkiToday();
  const week = weekRange(today);

  const rows = snapshot.employees
    .filter((e) => `${e.firstName} ${e.lastName} ${e.skills.join(" ")}`.toLowerCase().includes(query.toLowerCase()))
    .map((e) => ({
      employee: e,
      hours: weeklyHours(snapshot, e.id, today),
      absence: absencesOn(snapshot, e.id, today)[0],
    }))
    .sort(
      (a, b) =>
        Number(b.employee.isActive) - Number(a.employee.isActive) ||
        a.employee.lastName.localeCompare(b.employee.lastName, "fi"),
    );

  return (
    <div>
      <PageHeader
        title="Työntekijät"
        description={`Sopimustunnit ja käyttöaste viikolla ${isoWeekNumber(today)} (${formatDateShortFi(week.start)} – ${formatDateShortFi(week.end)}).`}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" /> Uusi työntekijä
          </Button>
        }
      />

      <SectionCard
        title="Henkilöstö"
        count={rows.length}
        actions={
          <div className="relative w-64">
            <Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Hae nimellä tai osaamisella"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="bg-white pl-8"
            />
          </div>
        }
      >
        {rows.length === 0 ? (
          <EmptyState title="Ei työntekijöitä" />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Nimi</TableHead>
                  <TableHead>Yhteystiedot</TableHead>
                  <TableHead>Osaaminen</TableHead>
                  <TableHead className="text-right">Sopimus</TableHead>
                  <TableHead className="w-[220px]">Käyttöaste tällä viikolla</TableHead>
                  <TableHead>Tila</TableHead>
                  <TableHead className="w-10 pr-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ employee: e, hours, absence }) => (
                  <TableRow key={e.id} className={e.isActive ? "" : "opacity-60"}>
                    <TableCell className="pl-5">
                      <Link href={`/tyontekijat/${e.id}`} className="font-medium hover:text-primary hover:underline">
                        {employeeName(e)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div>{e.phone}</div>
                      <div>{e.email}</div>
                    </TableCell>
                    <TableCell className="max-w-[220px]">
                      <div className="flex flex-wrap gap-1">
                        {e.skills.map((s) => (
                          <span key={s} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-slate-700">
                            {s}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="tabular text-right">{formatHours(e.weeklyContractHours)}</TableCell>
                    <TableCell>
                      <UtilizationBar
                        hours={hours.totalHours}
                        contract={hours.contractHours}
                        percent={hours.utilization}
                        compact
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <ActiveBadge active={e.isActive} />
                        {absence && <AbsenceBadge type={absence.absenceType} />}
                      </div>
                    </TableCell>
                    <TableCell className="pr-5">
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Toiminnot" />}>
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem render={<Link href={`/tyontekijat/${e.id}`} />}>
                            <Eye className="size-4" /> Näytä tiedot
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setEditing(e);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="size-4" /> Muokkaa
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(e)}>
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

      <EmployeeFormDialog open={formOpen} onOpenChange={setFormOpen} employee={editing} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Poistetaanko työntekijä?"
        description={`${employeeName(deleting ?? undefined)} poistetaan pysyvästi poissaoloineen. Työntekijää, jolla on keikkoja, ei voi poistaa – merkitse hänet silloin epäaktiiviseksi.`}
        confirmLabel="Poista työntekijä"
        onConfirm={async () => {
          if (deleting) await run(() => api.deleteEmployee(deleting.id), "Työntekijä poistettu.");
        }}
      />
      <p className="mt-3 text-xs text-muted-foreground">
        Tunnit: {formatHours(rows.reduce((s, r) => s + r.hours.totalHours, 0))} yhteensä tällä viikolla.
      </p>
    </div>
  );
}
