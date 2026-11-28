/**
 * CleanOps business logic. Shared by both environments:
 *  - local: executed on the server (server actions) with PrismaRepository
 *  - demo:  executed in the browser with MemoryRepository
 *
 * Every mutation re-reads current data inside a transaction and re-validates
 * before writing, so stale UI state can never create an invalid assignment.
 */
import { checkEligibility, findAbsenceConflicts, INELIGIBILITY_LABELS } from "./availability";
import { formatDateFi } from "./dates";
import { assigneeIds } from "./hours";
import { employeeName } from "./selectors";
import type { Repository, RepositoryOps } from "./repository";
import type {
  Absence,
  AbsenceInput,
  Customer,
  CustomerInput,
  Employee,
  EmployeeInput,
  Job,
  JobInput,
  JobStatus,
  OpResult,
  Site,
  SiteInput,
  Snapshot,
} from "./types";
import {
  normaliseStatus,
  validateAbsence,
  validateCustomer,
  validateEmployee,
  validateJob,
  validateSite,
} from "./validation";

export class DomainError extends Error {}

function fail(message: string): never {
  throw new DomainError(message);
}

async function guard<T>(fn: () => Promise<{ data: T; warnings?: string[] }>): Promise<OpResult<T>> {
  try {
    const { data, warnings } = await fn();
    return warnings?.length ? { ok: true, data, warnings } : { ok: true, data };
  } catch (err) {
    if (err instanceof DomainError) return { ok: false, error: err.message };
    console.error(err);
    return { ok: false, error: "Odottamaton virhe. Yritä uudelleen." };
  }
}

function assertEligible(snapshot: Snapshot, employeeId: string, job: Parameters<typeof checkEligibility>[2]) {
  const employee = snapshot.employees.find((e) => e.id === employeeId) ?? fail("Työntekijää ei löytynyt.");
  const result = checkEligibility(snapshot, employee, job);
  if (!result.eligible) {
    const details = result.reasons.map((r) => INELIGIBILITY_LABELS[r]).join(", ");
    fail(`${employeeName(employee)} ei ole käytettävissä: ${details}.`);
  }
  return employee;
}

function conflictWarnings(snapshot: Snapshot, filter: { absenceId?: string; employeeId?: string }): string[] {
  return findAbsenceConflicts(snapshot, filter).map(
    ({ job, employee }) =>
      `${employeeName(employee)} on poissa, mutta hänelle on jaettu keikka ${formatDateFi(job.date)} klo ${job.startTime}–${job.endTime}. Ratkaise manuaalisesti.`,
  );
}

export function createCleanOpsService(repo: Repository) {
  const tx = <T>(fn: (r: RepositoryOps, s: Snapshot) => Promise<{ data: T; warnings?: string[] }>) =>
    guard(() => repo.transaction(async (r) => fn(r, await r.getSnapshot())));

  return {
    getSnapshot: (): Promise<Snapshot> => repo.getSnapshot(),

    // ---- Employees ----------------------------------------------------------
    createEmployee: (input: EmployeeInput): Promise<OpResult<Employee>> =>
      tx(async (r) => {
        const error = validateEmployee(input);
        if (error) fail(error);
        return { data: await r.insertEmployee(clean(input)) };
      }),

    updateEmployee: (id: string, input: EmployeeInput): Promise<OpResult<Employee>> =>
      tx(async (r, s) => {
        const error = validateEmployee(input);
        if (error) fail(error);
        if (!s.employees.some((e) => e.id === id)) fail("Työntekijää ei löytynyt.");
        const data = await r.updateEmployee(id, clean(input));
        const warnings: string[] = [];
        if (!input.isActive) {
          const open = s.jobs.filter(
            (j) => (j.status === "PLANNED" || j.status === "IN_PROGRESS") && assigneeIds(s, j.id).includes(id),
          );
          if (open.length)
            warnings.push(`Työntekijällä on ${open.length} avointa keikkaa. Jaa ne tarvittaessa uudelleen.`);
        }
        return { data, warnings };
      }),

    deleteEmployee: (id: string): Promise<OpResult<undefined>> =>
      tx(async (r, s) => {
        if (!s.employees.some((e) => e.id === id)) fail("Työntekijää ei löytynyt.");
        const jobs = s.jobs.filter((j) => j.status !== "CANCELLED" && assigneeIds(s, j.id).includes(id));
        if (jobs.length)
          fail(`Työntekijällä on ${jobs.length} keikkaa. Poista jaot ensin tai merkitse työntekijä epäaktiiviseksi.`);
        await r.deleteEmployee(id);
        return { data: undefined };
      }),

    // ---- Customers & sites --------------------------------------------------
    createCustomer: (input: CustomerInput): Promise<OpResult<Customer>> =>
      tx(async (r) => {
        const error = validateCustomer(input);
        if (error) fail(error);
        return { data: await r.insertCustomer(clean(input)) };
      }),

    createSite: (input: SiteInput): Promise<OpResult<Site>> =>
      tx(async (r, s) => {
        const error = validateSite(input);
        if (error) fail(error);
        if (!s.customers.some((c) => c.id === input.customerId)) fail("Asiakasta ei löytynyt.");
        return { data: await r.insertSite(clean(input)) };
      }),

    // ---- Jobs -------------------------------------------------------------
    createJob: (input: JobInput): Promise<OpResult<Job>> =>
      tx(async (r, s) => {
        const error = validateJob(input);
        if (error) fail(error);
        if (!s.sites.some((site) => site.id === input.siteId)) fail("Kohdetta ei löytynyt.");
        const { employeeId, ...data } = input;
        data.status = normaliseStatus(data.status, Boolean(employeeId));
        if (employeeId && data.status !== "CANCELLED") assertEligible(s, employeeId, { ...data, id: "__new__" });
        const job = await r.insertJob({ ...data, description: data.description.trim() });
        if (employeeId) await r.replaceAssignments(job.id, [employeeId]);
        return { data: job };
      }),

    updateJob: (id: string, input: JobInput): Promise<OpResult<Job>> =>
      tx(async (r, s) => {
        const error = validateJob(input);
        if (error) fail(error);
        const existing = s.jobs.find((j) => j.id === id) ?? fail("Keikkaa ei löytynyt.");
        if (!s.sites.some((site) => site.id === input.siteId)) fail("Kohdetta ei löytynyt.");
        const { employeeId, ...data } = input;
        data.status = normaliseStatus(data.status, Boolean(employeeId));
        const current = assigneeIds(s, id)[0] ?? null;
        const schedulingChanged =
          employeeId !== current ||
          data.date !== existing.date ||
          data.startTime !== existing.startTime ||
          data.endTime !== existing.endTime ||
          data.estimatedHours !== existing.estimatedHours ||
          data.requiredSkills.join() !== existing.requiredSkills.join() ||
          (existing.status === "CANCELLED" && data.status !== "CANCELLED");
        // Re-validate availability whenever the scheduling-relevant data changes.
        if (employeeId && schedulingChanged && data.status !== "CANCELLED" && data.status !== "COMPLETED")
          assertEligible(s, employeeId, { ...data, id });
        const job = await r.updateJob(id, { ...data, description: data.description.trim() });
        if (employeeId !== current) await r.replaceAssignments(id, employeeId ? [employeeId] : []);
        return { data: job };
      }),

    deleteJob: (id: string): Promise<OpResult<undefined>> =>
      tx(async (r, s) => {
        if (!s.jobs.some((j) => j.id === id)) fail("Keikkaa ei löytynyt.");
        await r.deleteJob(id);
        return { data: undefined };
      }),

    /**
     * Core scheduling operation: assign (or reassign) a job to an employee.
     * Performs the final backend availability check before saving.
     */
    assignEmployee: (jobId: string, employeeId: string): Promise<OpResult<{ previousEmployeeId: string | null }>> =>
      tx(async (r, s) => {
        const job = s.jobs.find((j) => j.id === jobId) ?? fail("Keikkaa ei löytynyt.");
        if (job.status === "CANCELLED") fail("Peruttua keikkaa ei voi jakaa.");
        if (job.status === "COMPLETED") fail("Valmiin keikan työntekijää ei voi vaihtaa.");
        const previousEmployeeId = assigneeIds(s, jobId)[0] ?? null;
        if (previousEmployeeId === employeeId) return { data: { previousEmployeeId } };
        assertEligible(s, employeeId, job);
        await r.replaceAssignments(jobId, [employeeId]);
        if (job.status === "UNASSIGNED") await r.updateJob(jobId, { status: "PLANNED" });
        return { data: { previousEmployeeId } };
      }),

    unassignEmployee: (jobId: string): Promise<OpResult<undefined>> =>
      tx(async (r, s) => {
        const job = s.jobs.find((j) => j.id === jobId) ?? fail("Keikkaa ei löytynyt.");
        if (job.status === "COMPLETED") fail("Valmiin keikan työntekijää ei voi poistaa.");
        await r.replaceAssignments(jobId, []);
        if (job.status === "PLANNED" || job.status === "IN_PROGRESS")
          await r.updateJob(jobId, { status: "UNASSIGNED" });
        return { data: undefined };
      }),

    setJobStatus: (jobId: string, status: JobStatus): Promise<OpResult<Job>> =>
      tx(async (r, s) => {
        const job = s.jobs.find((j) => j.id === jobId) ?? fail("Keikkaa ei löytynyt.");
        const employeeId = assigneeIds(s, jobId)[0] ?? null;
        if (status === "UNASSIGNED" && employeeId) fail("Poista työntekijän jako, jotta keikka on jakamaton.");
        if ((status === "PLANNED" || status === "IN_PROGRESS" || status === "COMPLETED") && !employeeId)
          fail("Jaa keikka ensin työntekijälle.");
        if (job.status === "CANCELLED" && status !== "CANCELLED" && employeeId) assertEligible(s, employeeId, job);
        return { data: await r.updateJob(jobId, { status }) };
      }),

    // ---- Absences -----------------------------------------------------------
    createAbsence: (input: AbsenceInput): Promise<OpResult<Absence>> =>
      tx(async (r, s) => {
        const error = validateAbsence(input);
        if (error) fail(error);
        if (!s.employees.some((e) => e.id === input.employeeId)) fail("Työntekijää ei löytynyt.");
        const absence = await r.insertAbsence({ ...input, notes: input.notes.trim() });
        // Existing jobs are never deleted or reassigned automatically – warn only.
        return { data: absence, warnings: conflictWarnings(await r.getSnapshot(), { absenceId: absence.id }) };
      }),

    updateAbsence: (id: string, input: AbsenceInput): Promise<OpResult<Absence>> =>
      tx(async (r, s) => {
        const error = validateAbsence(input);
        if (error) fail(error);
        if (!s.absences.some((a) => a.id === id)) fail("Poissaoloa ei löytynyt.");
        const absence = await r.updateAbsence(id, { ...input, notes: input.notes.trim() });
        return { data: absence, warnings: conflictWarnings(await r.getSnapshot(), { absenceId: id }) };
      }),

    deleteAbsence: (id: string): Promise<OpResult<undefined>> =>
      tx(async (r, s) => {
        if (!s.absences.some((a) => a.id === id)) fail("Poissaoloa ei löytynyt.");
        await r.deleteAbsence(id);
        return { data: undefined };
      }),
  };
}

export type CleanOpsService = ReturnType<typeof createCleanOpsService>;
/** The API surface the UI talks to (identical in both modes). */
export type CleanOpsApi = CleanOpsService;

function clean<T extends object>(input: T): T {
  const out = { ...input } as Record<string, unknown>;
  for (const [k, v] of Object.entries(out)) if (typeof v === "string") out[k] = v.trim();
  if (Array.isArray(out.skills))
    out.skills = [...new Set((out.skills as string[]).map((s) => s.trim()).filter(Boolean))];
  return out as T;
}
