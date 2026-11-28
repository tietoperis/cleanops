"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Clock,
  MapPin,
  Pencil,
  Phone,
  StickyNote,
  Trash2,
  Wrench,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState, PageHeader, SectionCard } from "@/components/shared/page-header";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StatusBadge } from "@/components/shared/status-badge";
import { UtilizationBar } from "@/components/shared/utilization-bar";
import { absencesOn } from "@/domain/availability";
import { formatDateLongFi, formatHours } from "@/domain/dates";
import { jobHours, weeklyHours } from "@/domain/hours";
import { JOB_STATUS_LABELS } from "@/domain/labels";
import { employeeName, jobView } from "@/domain/selectors";
import { JOB_STATUSES, type JobStatus } from "@/domain/types";
import { useData } from "@/lib/data/data-provider";
import { AssignSelect } from "./assign-select";
import { JobFormDialog } from "./job-form-dialog";

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-2.5">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-sm">{children}</div>
      </div>
    </div>
  );
}

export function JobDetailView({ id }: { id: string }) {
  const { snapshot, api, run } = useData();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const job = snapshot.jobs.find((j) => j.id === id);

  if (!job) {
    return (
      <SectionCard title="Keikkaa ei löytynyt">
        <EmptyState title="Keikka on poistettu tai linkki on virheellinen." />
        <div className="px-5 pb-5">
          <Link href="/keikat" className={buttonVariants({ variant: "outline" })}>
            Takaisin keikkoihin
          </Link>
        </div>
      </SectionCard>
    );
  }

  const { site, customer, employees } = jobView(snapshot, job);

  return (
    <div>
      <Link
        href="/keikat"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Keikat
      </Link>
      <PageHeader
        title={site?.name ?? "Keikka"}
        description={
          <span className="inline-flex items-center gap-2">
            {customer?.name} <StatusBadge status={job.status} />
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> Muokkaa
            </Button>
            <Button variant="outline" className="text-rose-600 hover:text-rose-700" onClick={() => setDeleting(true)}>
              <Trash2 className="size-4" /> Poista
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard
          title="Keikan tiedot"
          className="lg:col-span-2"
          bodyClassName="grid gap-x-8 px-5 py-2 sm:grid-cols-2"
        >
          <Row icon={<CalendarDays className="size-4" />} label="Päivä">
            <span className="capitalize">{formatDateLongFi(job.date)}</span>
          </Row>
          <Row icon={<Clock className="size-4" />} label="Aika ja kesto">
            <span className="tabular">
              {job.startTime}–{job.endTime} · arvio {formatHours(job.estimatedHours)}
              {job.actualHours != null && ` · toteutunut ${formatHours(job.actualHours)}`}
            </span>
          </Row>
          <Row icon={<MapPin className="size-4" />} label="Osoite">
            {site?.address}, {site?.city}
          </Row>
          <Row icon={<Building2 className="size-4" />} label="Asiakas">
            {customer?.name}
            {customer?.contactPerson && (
              <div className="text-xs text-muted-foreground">Yhteyshenkilö: {customer.contactPerson}</div>
            )}
          </Row>
          {customer?.phone && (
            <Row icon={<Phone className="size-4" />} label="Asiakkaan puhelin">
              {customer.phone}
            </Row>
          )}
          <Row icon={<Wrench className="size-4" />} label="Vaadittu osaaminen">
            {job.requiredSkills.length ? job.requiredSkills.join(", ") : "–"}
          </Row>
          <Row icon={<StickyNote className="size-4" />} label="Kuvaus">
            {job.description || "–"}
          </Row>
          {site?.notes && (
            <Row icon={<StickyNote className="size-4" />} label="Kohteen lisätiedot">
              {site.notes}
            </Row>
          )}
        </SectionCard>

        <div className="flex flex-col gap-6">
          <SectionCard title="Työntekijä" bodyClassName="space-y-4 p-5">
            <AssignSelect job={job} />
            {employees.map((e) => {
              const h = weeklyHours(snapshot, e.id, job.date);
              const absent = absencesOn(snapshot, e.id, job.date).length > 0;
              return (
                <div key={e.id} className="rounded-lg border p-3">
                  <Link href={`/tyontekijat/${e.id}`} className="text-sm font-medium hover:underline">
                    {employeeName(e)}
                  </Link>
                  <p className="mb-2 text-xs text-muted-foreground">{e.phone}</p>
                  <UtilizationBar hours={h.totalHours} contract={h.contractHours} percent={h.utilization} compact />
                  {absent && (
                    <p className="mt-2 text-xs font-medium text-amber-700">
                      Työntekijä on poissa keikan päivänä – vaihda työntekijä.
                    </p>
                  )}
                </div>
              );
            })}
            {employees.length === 0 && <p className="text-sm text-muted-foreground">Keikka on jakamaton.</p>}
          </SectionCard>

          <SectionCard title="Tila" bodyClassName="p-5 space-y-2">
            <SimpleSelect
              value={job.status}
              aria-label="Keikan tila"
              onChange={(v) =>
                run(
                  () => api.setJobStatus(job.id, v as JobStatus),
                  `Tila muutettu: ${JOB_STATUS_LABELS[v as JobStatus]}`,
                )
              }
              options={JOB_STATUSES.map((s) => ({ value: s, label: JOB_STATUS_LABELS[s] }))}
            />
            <p className="text-xs text-muted-foreground">
              Tuntilaskentaan:{" "}
              {job.status === "CANCELLED" || job.status === "UNASSIGNED" ? "ei lasketa" : formatHours(jobHours(job))}
            </p>
          </SectionCard>
        </div>
      </div>

      <JobFormDialog open={editing} onOpenChange={setEditing} job={job} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Poistetaanko keikka?"
        description="Keikka ja sen työntekijäjako poistetaan pysyvästi."
        confirmLabel="Poista keikka"
        onConfirm={async () => {
          const res = await run(() => api.deleteJob(job.id), "Keikka poistettu.");
          if (res.ok) router.push("/keikat");
        }}
      />
    </div>
  );
}
