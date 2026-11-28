/**
 * Demo adapter: in-memory repository. Runs entirely in the browser and has no
 * dependency on Prisma, SQLite or any server-side storage. Data resets when
 * the page is reloaded (the store is re-created from seed data).
 */
import { createMutex, type Repository, type RepositoryOps } from "@/domain/repository";
import type { Snapshot } from "@/domain/types";

const uuid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

const clone = <T>(v: T): T => structuredClone(v);

function notFound(what: string): never {
  throw new Error(`${what} not found`);
}

function opsFor(state: Snapshot): RepositoryOps {
  const now = () => new Date().toISOString();
  return {
    async getSnapshot() {
      return clone(state);
    },
    async insertEmployee(input) {
      const e = { ...input, id: uuid(), createdAt: now(), updatedAt: now() };
      state.employees.push(e);
      return clone(e);
    },
    async updateEmployee(id, input) {
      const e = state.employees.find((x) => x.id === id) ?? notFound("Employee");
      Object.assign(e, input, { updatedAt: now() });
      return clone(e);
    },
    async deleteEmployee(id) {
      state.employees = state.employees.filter((e) => e.id !== id);
      state.assignments = state.assignments.filter((a) => a.employeeId !== id);
      state.absences = state.absences.filter((a) => a.employeeId !== id);
    },
    async insertCustomer(input) {
      const c = { ...input, id: uuid(), createdAt: now() };
      state.customers.push(c);
      return clone(c);
    },
    async insertSite(input) {
      const s = { ...input, id: uuid() };
      state.sites.push(s);
      return clone(s);
    },
    async insertJob(input) {
      const j = { ...input, id: uuid(), createdAt: now(), updatedAt: now() };
      state.jobs.push(j);
      return clone(j);
    },
    async updateJob(id, input) {
      const j = state.jobs.find((x) => x.id === id) ?? notFound("Job");
      Object.assign(j, input, { updatedAt: now() });
      return clone(j);
    },
    async deleteJob(id) {
      state.jobs = state.jobs.filter((j) => j.id !== id);
      state.assignments = state.assignments.filter((a) => a.jobId !== id);
    },
    async replaceAssignments(jobId, employeeIds) {
      const unique = [...new Set(employeeIds)];
      const kept = state.assignments.filter((a) => a.jobId === jobId && unique.includes(a.employeeId));
      state.assignments = state.assignments.filter((a) => a.jobId !== jobId).concat(kept);
      for (const employeeId of unique) {
        if (!kept.some((a) => a.employeeId === employeeId))
          state.assignments.push({ id: uuid(), jobId, employeeId, createdAt: now() });
      }
    },
    async insertAbsence(input) {
      const a = { ...input, id: uuid(), createdAt: now() };
      state.absences.push(a);
      return clone(a);
    },
    async updateAbsence(id, input) {
      const a = state.absences.find((x) => x.id === id) ?? notFound("Absence");
      Object.assign(a, input);
      return clone(a);
    },
    async deleteAbsence(id) {
      state.absences = state.absences.filter((a) => a.id !== id);
    },
  };
}

export class MemoryRepository implements Repository {
  private state: Snapshot;
  private runExclusive = createMutex();
  private listeners = new Set<() => void>();

  constructor(initial: Snapshot) {
    this.state = clone(initial);
  }

  /** Replace all data (used by "Reset demo"). */
  reset(data: Snapshot) {
    this.state = clone(data);
    this.emit();
  }

  /** Current immutable state (replaced on every commit) for useSyncExternalStore. */
  current = (): Snapshot => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    for (const l of this.listeners) l();
  }

  /** Copy-on-write transaction: changes are committed only if `fn` succeeds. */
  transaction<T>(fn: (tx: RepositoryOps) => Promise<T>): Promise<T> {
    return this.runExclusive(async () => {
      const draft = clone(this.state);
      const result = await fn(opsFor(draft));
      this.state = draft;
      this.emit();
      return result;
    });
  }

  private direct<K extends keyof RepositoryOps>(key: K): RepositoryOps[K] {
    return ((...args: unknown[]) =>
      this.transaction((tx) => (tx[key] as (...a: unknown[]) => Promise<unknown>)(...args))) as RepositoryOps[K];
  }

  getSnapshot = async () => clone(this.state);
  insertEmployee = this.direct("insertEmployee");
  updateEmployee = this.direct("updateEmployee");
  deleteEmployee = this.direct("deleteEmployee");
  insertCustomer = this.direct("insertCustomer");
  insertSite = this.direct("insertSite");
  insertJob = this.direct("insertJob");
  updateJob = this.direct("updateJob");
  deleteJob = this.direct("deleteJob");
  replaceAssignments = this.direct("replaceAssignments");
  insertAbsence = this.direct("insertAbsence");
  updateAbsence = this.direct("updateAbsence");
  deleteAbsence = this.direct("deleteAbsence");
}
