/**
 * Employee eligibility and ranking for job assignment.
 *
 * An employee is eligible for a job only if (spec Part 5):
 *  1. the employee is active,
 *  2. the employee is not absent on the job date,
 *  3. the employee has no overlapping (non-cancelled) job,
 *  4. the employee has enough available contract time that week
 *     (weekly hours + job hours <= weekly contract hours),
 *  5. the employee has all required skills of the job.
 *
 * Eligible employees are ranked by weekly utilization ascending.
 */
import { isDateInRange, timesOverlap } from "./dates";
import { jobHours, jobsForEmployee, weeklyHours, type WeeklyHours } from "./hours";
import type { Absence, Employee, Job, Snapshot } from "./types";

export type IneligibilityReason = "INACTIVE" | "ABSENT" | "OVERLAP" | "NO_CAPACITY" | "MISSING_SKILLS";

export const INELIGIBILITY_LABELS: Record<IneligibilityReason, string> = {
  INACTIVE: "Työntekijä ei ole aktiivinen",
  ABSENT: "Työntekijä on poissa keikan päivänä",
  OVERLAP: "Työntekijällä on päällekkäinen keikka",
  NO_CAPACITY: "Viikon sopimustunnit eivät riitä",
  MISSING_SKILLS: "Työntekijältä puuttuu vaadittu osaaminen",
};

export interface EligibilityResult {
  eligible: boolean;
  reasons: IneligibilityReason[];
  hours: WeeklyHours;
  /** Utilization if the job were assigned to this employee. */
  projectedUtilization: number;
  overlappingJobs: Job[];
  absences: Absence[];
  missingSkills: string[];
}

type JobLike = Pick<
  Job,
  "id" | "date" | "startTime" | "endTime" | "requiredSkills" | "status" | "estimatedHours" | "actualHours"
>;

export function absencesOn(snapshot: Pick<Snapshot, "absences">, employeeId: string, date: string): Absence[] {
  return snapshot.absences.filter((a) => a.employeeId === employeeId && isDateInRange(date, a.startDate, a.endDate));
}

export function overlappingJobs(
  snapshot: Pick<Snapshot, "assignments" | "jobs">,
  employeeId: string,
  job: JobLike,
): Job[] {
  return jobsForEmployee(snapshot, employeeId).filter(
    (other) =>
      other.id !== job.id &&
      other.status !== "CANCELLED" &&
      other.date === job.date &&
      timesOverlap(other.startTime, other.endTime, job.startTime, job.endTime),
  );
}

export function checkEligibility(snapshot: Snapshot, employee: Employee, job: JobLike): EligibilityResult {
  const reasons: IneligibilityReason[] = [];
  if (!employee.isActive) reasons.push("INACTIVE");

  const absences = absencesOn(snapshot, employee.id, job.date);
  if (absences.length > 0) reasons.push("ABSENT");

  const overlaps = overlappingJobs(snapshot, employee.id, job);
  if (overlaps.length > 0) reasons.push("OVERLAP");

  // Hours excluding this job, so re-validating an existing assignment
  // (or reassigning) never double counts the job itself.
  const hours = weeklyHours(snapshot, employee.id, job.date, { excludeJobId: job.id });
  const addHours = jobHours({ ...job, status: job.status === "COMPLETED" ? "COMPLETED" : "PLANNED" });
  const projectedHours = hours.totalHours + addHours;
  // Small epsilon avoids floating point false negatives (e.g. 37.5 vs 37.50000001).
  if (projectedHours > employee.weeklyContractHours + 1e-9) reasons.push("NO_CAPACITY");

  const skills = new Set(employee.skills.map((s) => s.toLowerCase()));
  const missingSkills = job.requiredSkills.filter((s) => !skills.has(s.toLowerCase()));
  if (missingSkills.length > 0) reasons.push("MISSING_SKILLS");

  return {
    eligible: reasons.length === 0,
    reasons,
    hours,
    projectedUtilization:
      employee.weeklyContractHours > 0 ? (projectedHours / employee.weeklyContractHours) * 100 : Infinity,
    overlappingJobs: overlaps,
    absences,
    missingSkills,
  };
}

export interface RankedEmployee {
  employee: Employee;
  hours: WeeklyHours;
  projectedUtilization: number;
}

/** Comparator: lowest utilization first, then fewest hours, then name. */
export function compareByUtilization(a: RankedEmployee, b: RankedEmployee): number {
  return (
    a.hours.utilization - b.hours.utilization ||
    a.hours.totalHours - b.hours.totalHours ||
    a.employee.lastName.localeCompare(b.employee.lastName, "fi") ||
    a.employee.firstName.localeCompare(b.employee.firstName, "fi")
  );
}

/**
 * Eligible employees for a job, sorted by weekly utilization ascending.
 * Used by both the dashboard and the scheduling page.
 */
export function rankEligibleEmployees(snapshot: Snapshot, job: JobLike): RankedEmployee[] {
  const ranked: RankedEmployee[] = [];
  for (const employee of snapshot.employees) {
    const result = checkEligibility(snapshot, employee, job);
    if (!result.eligible) continue;
    ranked.push({ employee, hours: result.hours, projectedUtilization: result.projectedUtilization });
  }
  return ranked.sort(compareByUtilization);
}

/** All employees with eligibility info (for diagnostics in the UI). */
export function evaluateAllEmployees(snapshot: Snapshot, job: JobLike) {
  return snapshot.employees.map((employee) => ({ employee, ...checkEligibility(snapshot, employee, job) }));
}

export interface AbsenceConflict {
  job: Job;
  employee: Employee;
  absence: Absence;
}

/**
 * Assigned, still-open jobs (PLANNED / IN_PROGRESS) whose employee is absent.
 * These are never auto-resolved – the manager must resolve them manually.
 */
export function findAbsenceConflicts(
  snapshot: Snapshot,
  filter?: { absenceId?: string; employeeId?: string },
): AbsenceConflict[] {
  const conflicts: AbsenceConflict[] = [];
  for (const absence of snapshot.absences) {
    if (filter?.absenceId && absence.id !== filter.absenceId) continue;
    if (filter?.employeeId && absence.employeeId !== filter.employeeId) continue;
    const employee = snapshot.employees.find((e) => e.id === absence.employeeId);
    if (!employee) continue;
    for (const job of jobsForEmployee(snapshot, absence.employeeId)) {
      if (job.status !== "PLANNED" && job.status !== "IN_PROGRESS") continue;
      if (!isDateInRange(job.date, absence.startDate, absence.endDate)) continue;
      conflicts.push({ job, employee, absence });
    }
  }
  return conflicts.sort((a, b) => (a.job.date + a.job.startTime).localeCompare(b.job.date + b.job.startTime));
}
