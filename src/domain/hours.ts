/**
 * Working-hour calculations.
 *
 * Rules (spec Part 5 "Weekly calculation rules"):
 *  - Week = Monday 00:00 – Sunday 23:59, Europe/Helsinki.
 *  - Counted: PLANNED (confirmed future), IN_PROGRESS and COMPLETED jobs.
 *  - Not counted: CANCELLED jobs, UNASSIGNED jobs, duplicate assignments.
 *  - Planned (estimated) duration is used unless the job is COMPLETED and an
 *    actual duration has been explicitly recorded.
 *  - A job is never counted twice for the same employee.
 */
import { isDateInRange, weekRange } from "./dates";
import type { ISODate, Job, JobStatus, Snapshot } from "./types";

export const COUNTED_STATUSES: ReadonlySet<JobStatus> = new Set(["PLANNED", "IN_PROGRESS", "COMPLETED"]);

/** Hours a job contributes for one assigned employee. */
export function jobHours(job: Pick<Job, "status" | "estimatedHours" | "actualHours">): number {
  if (job.status === "COMPLETED" && job.actualHours != null) return job.actualHours;
  return job.estimatedHours;
}

export function isJobCounted(job: Pick<Job, "status">): boolean {
  return COUNTED_STATUSES.has(job.status);
}

/** Employee ids assigned to a job, de-duplicated. */
export function assigneeIds(snapshot: Pick<Snapshot, "assignments">, jobId: string): string[] {
  return [...new Set(snapshot.assignments.filter((a) => a.jobId === jobId).map((a) => a.employeeId))];
}

/** Jobs assigned to an employee, de-duplicated (each job at most once). */
export function jobsForEmployee(snapshot: Pick<Snapshot, "assignments" | "jobs">, employeeId: string): Job[] {
  const jobIds = new Set(snapshot.assignments.filter((a) => a.employeeId === employeeId).map((a) => a.jobId));
  return snapshot.jobs.filter((j) => jobIds.has(j.id));
}

export interface WeeklyHours {
  employeeId: string;
  weekStart: ISODate;
  weekEnd: ISODate;
  contractHours: number;
  /** PLANNED + IN_PROGRESS */
  plannedHours: number;
  /** COMPLETED */
  completedHours: number;
  totalHours: number;
  /** total / contract * 100 */
  utilization: number;
}

export function utilizationPercent(hours: number, contractHours: number): number {
  if (contractHours <= 0) return hours > 0 ? Infinity : 0;
  return (hours / contractHours) * 100;
}

export function weeklyHours(
  snapshot: Pick<Snapshot, "assignments" | "jobs" | "employees">,
  employeeId: string,
  dateInWeek: ISODate,
  options: { excludeJobId?: string } = {},
): WeeklyHours {
  const { start, end } = weekRange(dateInWeek);
  const employee = snapshot.employees.find((e) => e.id === employeeId);
  const contractHours = employee?.weeklyContractHours ?? 0;
  let plannedHours = 0;
  let completedHours = 0;
  for (const job of jobsForEmployee(snapshot, employeeId)) {
    if (job.id === options.excludeJobId) continue;
    if (!isJobCounted(job)) continue;
    if (!isDateInRange(job.date, start, end)) continue;
    if (job.status === "COMPLETED") completedHours += jobHours(job);
    else plannedHours += jobHours(job);
  }
  const totalHours = plannedHours + completedHours;
  return {
    employeeId,
    weekStart: start,
    weekEnd: end,
    contractHours,
    plannedHours,
    completedHours,
    totalHours,
    utilization: utilizationPercent(totalHours, contractHours),
  };
}
