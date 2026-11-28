/** Read-model helpers shared by all pages. Pure functions over a Snapshot. */
import { absencesOn } from "./availability";
import { assigneeIds, isJobCounted, jobHours, weeklyHours } from "./hours";
import type { Customer, Employee, ISODate, Job, Site, Snapshot } from "./types";

export interface JobView {
  job: Job;
  site: Site | undefined;
  customer: Customer | undefined;
  employees: Employee[];
}

export function employeeName(e: Pick<Employee, "firstName" | "lastName"> | undefined): string {
  return e ? `${e.firstName} ${e.lastName}` : "–";
}

export function sortJobs(jobs: Job[]): Job[] {
  return [...jobs].sort((a, b) => (a.date + a.startTime + a.endTime).localeCompare(b.date + b.startTime + b.endTime));
}

export function jobView(snapshot: Snapshot, job: Job): JobView {
  const site = snapshot.sites.find((s) => s.id === job.siteId);
  const customer = site ? snapshot.customers.find((c) => c.id === site.customerId) : undefined;
  const ids = assigneeIds(snapshot, job.id);
  const employees = ids
    .map((id) => snapshot.employees.find((e) => e.id === id))
    .filter((e): e is Employee => Boolean(e));
  return { job, site, customer, employees };
}

export function isUnassigned(snapshot: Snapshot, job: Job): boolean {
  return job.status !== "CANCELLED" && assigneeIds(snapshot, job.id).length === 0;
}

export function unassignedJobs(snapshot: Snapshot, date?: ISODate): Job[] {
  return sortJobs(snapshot.jobs.filter((j) => (!date || j.date === date) && isUnassigned(snapshot, j)));
}

export interface DayEmployeeRow {
  employee: Employee;
  jobs: Job[];
  hours: number;
  status: "IN_PROGRESS" | "COMPLETED" | "PLANNED";
}

export interface DashboardStats {
  date: ISODate;
  totalJobs: number;
  cancelledJobs: number;
  assignedJobs: number;
  unassignedJobs: number;
  employeesOnShift: number;
  absentEmployees: number;
  plannedHours: number;
  unassigned: Job[];
  dayEmployees: DayEmployeeRow[];
  dayAbsences: { employee: Employee; absence: Snapshot["absences"][number] }[];
}

/** All dashboard figures are derived from the current snapshot – never hardcoded. */
export function computeDashboard(snapshot: Snapshot, date: ISODate): DashboardStats {
  const dayJobs = snapshot.jobs.filter((j) => j.date === date);
  const active = dayJobs.filter((j) => j.status !== "CANCELLED");
  const unassigned = sortJobs(active.filter((j) => assigneeIds(snapshot, j.id).length === 0));
  const assigned = active.filter((j) => assigneeIds(snapshot, j.id).length > 0);

  const byEmployee = new Map<string, Job[]>();
  let plannedHours = 0;
  for (const job of assigned) {
    for (const employeeId of assigneeIds(snapshot, job.id)) {
      if (!byEmployee.has(employeeId)) byEmployee.set(employeeId, []);
      byEmployee.get(employeeId)!.push(job);
      if (isJobCounted(job)) plannedHours += jobHours(job);
    }
  }

  const dayEmployees: DayEmployeeRow[] = [];
  for (const [employeeId, jobs] of byEmployee) {
    const employee = snapshot.employees.find((e) => e.id === employeeId);
    if (!employee) continue;
    const status = jobs.some((j) => j.status === "IN_PROGRESS")
      ? "IN_PROGRESS"
      : jobs.every((j) => j.status === "COMPLETED")
        ? "COMPLETED"
        : "PLANNED";
    dayEmployees.push({
      employee,
      jobs: sortJobs(jobs),
      hours: jobs.filter(isJobCounted).reduce((sum, j) => sum + jobHours(j), 0),
      status,
    });
  }
  dayEmployees.sort((a, b) => a.jobs[0].startTime.localeCompare(b.jobs[0].startTime));

  const dayAbsences = snapshot.employees
    .flatMap((employee) => absencesOn(snapshot, employee.id, date).map((absence) => ({ employee, absence })))
    .sort((a, b) => a.employee.lastName.localeCompare(b.employee.lastName, "fi"));

  return {
    date,
    totalJobs: active.length,
    cancelledJobs: dayJobs.length - active.length,
    assignedJobs: assigned.length,
    unassignedJobs: unassigned.length,
    employeesOnShift: dayEmployees.length,
    absentEmployees: new Set(dayAbsences.map((a) => a.employee.id)).size,
    plannedHours,
    unassigned,
    dayEmployees,
    dayAbsences,
  };
}

export function upcomingJobsForEmployee(snapshot: Snapshot, employeeId: string, fromDate: ISODate): Job[] {
  const ids = new Set(snapshot.assignments.filter((a) => a.employeeId === employeeId).map((a) => a.jobId));
  return sortJobs(snapshot.jobs.filter((j) => ids.has(j.id) && j.date >= fromDate && j.status !== "CANCELLED"));
}

export { weeklyHours };
