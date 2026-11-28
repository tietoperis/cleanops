/**
 * Local adapter: SQLite via Prisma. Server-only – never imported in demo mode.
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import { createMutex, type Repository, type RepositoryOps } from "@/domain/repository";
import type { Absence, AbsenceType, Customer, Employee, Job, JobAssignment, JobStatus, Site } from "@/domain/types";

type Db = PrismaClient | Prisma.TransactionClient;

const parseList = (v: string): string[] => {
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

type EmployeeRow = Awaited<ReturnType<PrismaClient["employee"]["findFirstOrThrow"]>>;
type CustomerRow = Awaited<ReturnType<PrismaClient["customer"]["findFirstOrThrow"]>>;
type JobRow = Awaited<ReturnType<PrismaClient["job"]["findFirstOrThrow"]>>;
type AssignmentRow = Awaited<ReturnType<PrismaClient["jobAssignment"]["findFirstOrThrow"]>>;
type AbsenceRow = Awaited<ReturnType<PrismaClient["absence"]["findFirstOrThrow"]>>;

const toEmployee = (r: EmployeeRow): Employee => ({
  ...r,
  skills: parseList(r.skills),
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});
const toCustomer = (r: CustomerRow): Customer => ({ ...r, createdAt: r.createdAt.toISOString() });
const toJob = (r: JobRow): Job => ({
  ...r,
  status: r.status as JobStatus,
  requiredSkills: parseList(r.requiredSkills),
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});
const toAssignment = (r: AssignmentRow): JobAssignment => ({ ...r, createdAt: r.createdAt.toISOString() });
const toAbsence = (r: AbsenceRow): Absence => ({
  ...r,
  absenceType: r.absenceType as AbsenceType,
  createdAt: r.createdAt.toISOString(),
});

function serialiseLists<T extends Record<string, unknown>>(input: T) {
  const out: Record<string, unknown> = { ...input };
  if (Array.isArray(out.skills)) out.skills = JSON.stringify(out.skills);
  if (Array.isArray(out.requiredSkills)) out.requiredSkills = JSON.stringify(out.requiredSkills);
  return out;
}

function opsFor(db: Db): RepositoryOps {
  return {
    async getSnapshot() {
      const [employees, customers, sites, jobs, assignments, absences] = await Promise.all([
        db.employee.findMany({ orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
        db.customer.findMany({ orderBy: { name: "asc" } }),
        db.site.findMany({ orderBy: { name: "asc" } }),
        db.job.findMany({ orderBy: [{ date: "asc" }, { startTime: "asc" }] }),
        db.jobAssignment.findMany(),
        db.absence.findMany({ orderBy: { startDate: "asc" } }),
      ]);
      return {
        employees: employees.map(toEmployee),
        customers: customers.map(toCustomer),
        sites: sites as Site[],
        jobs: jobs.map(toJob),
        assignments: assignments.map(toAssignment),
        absences: absences.map(toAbsence),
      };
    },
    async insertEmployee(input) {
      return toEmployee(await db.employee.create({ data: serialiseLists({ ...input }) as Prisma.EmployeeCreateInput }));
    },
    async updateEmployee(id, input) {
      return toEmployee(
        await db.employee.update({ where: { id }, data: serialiseLists({ ...input }) as Prisma.EmployeeUpdateInput }),
      );
    },
    async deleteEmployee(id) {
      await db.employee.delete({ where: { id } });
    },
    async insertCustomer(input) {
      return toCustomer(await db.customer.create({ data: input }));
    },
    async insertSite(input) {
      return (await db.site.create({ data: input })) as Site;
    },
    async insertJob(input) {
      return toJob(await db.job.create({ data: serialiseLists({ ...input }) as Prisma.JobUncheckedCreateInput }));
    },
    async updateJob(id, input) {
      return toJob(
        await db.job.update({ where: { id }, data: serialiseLists({ ...input }) as Prisma.JobUncheckedUpdateInput }),
      );
    },
    async deleteJob(id) {
      await db.job.delete({ where: { id } });
    },
    async replaceAssignments(jobId, employeeIds) {
      const unique = [...new Set(employeeIds)];
      await db.jobAssignment.deleteMany({ where: { jobId, employeeId: { notIn: unique } } });
      for (const employeeId of unique) {
        await db.jobAssignment.upsert({
          where: { jobId_employeeId: { jobId, employeeId } },
          create: { jobId, employeeId },
          update: {},
        });
      }
    },
    async insertAbsence(input) {
      return toAbsence(await db.absence.create({ data: input }));
    },
    async updateAbsence(id, input) {
      return toAbsence(await db.absence.update({ where: { id }, data: input }));
    },
    async deleteAbsence(id) {
      await db.absence.delete({ where: { id } });
    },
  };
}

// Serialises writes within this Node process; the SQLite transaction gives
// atomicity. Together they form the final availability check for
// simultaneous assignment attempts.
const runExclusive = createMutex();

export function createPrismaRepository(prisma: PrismaClient): Repository {
  return {
    ...opsFor(prisma),
    transaction: (fn) => runExclusive(() => prisma.$transaction((tx) => fn(opsFor(tx)), { timeout: 15_000 })),
  };
}
