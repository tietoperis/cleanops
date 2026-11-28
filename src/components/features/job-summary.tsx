"use client";
import Link from "next/link";
import { Clock, MapPin, Wrench } from "lucide-react";
import { formatDateShortFi, formatHours } from "@/domain/dates";
import type { JobView } from "@/domain/selectors";

/** Compact job description block used in lists and cards. */
export function JobSummary({ view, showDate = false }: { view: JobView; showDate?: boolean }) {
  const { job, site, customer } = view;
  return (
    <div className="min-w-0">
      <Link href={`/keikat/${job.id}`} className="block truncate font-medium hover:text-primary hover:underline">
        {site?.name ?? "Tuntematon kohde"}
      </Link>
      <p className="truncate text-xs text-muted-foreground">
        {customer?.name} · {job.description}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="tabular inline-flex items-center gap-1 font-medium text-foreground">
          <Clock className="size-3.5" />
          {showDate && `${formatDateShortFi(job.date)} `}
          {job.startTime}–{job.endTime}
          <span className="font-normal text-muted-foreground">({formatHours(job.estimatedHours)})</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-3.5" />
          {site?.address}, {site?.city}
        </span>
        {job.requiredSkills.length > 0 && (
          <span className="inline-flex items-center gap-1 text-violet-700">
            <Wrench className="size-3.5" />
            {job.requiredSkills.join(", ")}
          </span>
        )}
      </div>
    </div>
  );
}
