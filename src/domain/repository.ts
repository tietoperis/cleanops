/**
 * Shared data-access interface. Implemented by:
 *  - PrismaRepository (local mode, SQLite)   → src/server/prisma-repository.ts
 *  - MemoryRepository (demo mode, in-memory) → src/lib/data/memory-repository.ts
 *
 * Repositories are dumb persistence: all business rules live in
 * src/domain/service.ts, which is shared by both modes.
 */
import type {
  Absence,
  AbsenceInput,
  Customer,
  CustomerInput,
  Employee,
  EmployeeInput,
  Job,
  JobInput,
  Site,
  SiteInput,
  Snapshot,
} from "./types";

export type JobData = Omit<JobInput, "employeeId">;

export interface RepositoryOps {
  getSnapshot(): Promise<Snapshot>;

  insertEmployee(input: EmployeeInput): Promise<Employee>;
  updateEmployee(id: string, input: EmployeeInput): Promise<Employee>;
  deleteEmployee(id: string): Promise<void>;

  insertCustomer(input: CustomerInput): Promise<Customer>;
  insertSite(input: SiteInput): Promise<Site>;

  insertJob(input: JobData): Promise<Job>;
  updateJob(id: string, input: Partial<JobData>): Promise<Job>;
  deleteJob(id: string): Promise<void>;

  /** Replace the set of employees assigned to a job (duplicates are ignored). */
  replaceAssignments(jobId: string, employeeIds: string[]): Promise<void>;

  insertAbsence(input: AbsenceInput): Promise<Absence>;
  updateAbsence(id: string, input: AbsenceInput): Promise<Absence>;
  deleteAbsence(id: string): Promise<void>;
}

export interface Repository extends RepositoryOps {
  /**
   * Run `fn` atomically and serialised with other transactions. Business
   * rules re-validate inside the transaction, which is the final backend
   * availability check for simultaneous assignments.
   */
  transaction<T>(fn: (tx: RepositoryOps) => Promise<T>): Promise<T>;
}

/** Tiny promise-based mutex used by both adapters to serialise writes. */
export function createMutex() {
  let tail: Promise<unknown> = Promise.resolve();
  return function runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = tail.then(fn, fn);
    tail = run.catch(() => undefined);
    return run;
  };
}
