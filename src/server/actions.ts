"use server";
/**
 * Server actions for LOCAL mode. They run the shared business logic
 * (createCleanOpsService) on top of the Prisma/SQLite repository.
 *
 * Prisma is loaded lazily with a dynamic import, so nothing related to
 * SQLite is initialised unless an action is actually called – which never
 * happens in demo mode (the client uses the in-memory adapter instead).
 */
import type { CleanOpsService } from "@/domain/service";
import type { AbsenceInput, CustomerInput, EmployeeInput, JobInput, JobStatus, SiteInput } from "@/domain/types";

let service: CleanOpsService | null = null;

async function svc(): Promise<CleanOpsService> {
  if (process.env.NEXT_PUBLIC_APP_MODE === "demo") {
    throw new Error("Server persistence is disabled in demo mode.");
  }
  if (!service) {
    const [{ getPrisma }, { createPrismaRepository }, { createCleanOpsService }] = await Promise.all([
      import("./db"),
      import("./prisma-repository"),
      import("@/domain/service"),
    ]);
    service = createCleanOpsService(createPrismaRepository(getPrisma()));
  }
  return service;
}

export async function getSnapshot() {
  return (await svc()).getSnapshot();
}
export async function createEmployee(input: EmployeeInput) {
  return (await svc()).createEmployee(input);
}
export async function updateEmployee(id: string, input: EmployeeInput) {
  return (await svc()).updateEmployee(id, input);
}
export async function deleteEmployee(id: string) {
  return (await svc()).deleteEmployee(id);
}
export async function createCustomer(input: CustomerInput) {
  return (await svc()).createCustomer(input);
}
export async function createSite(input: SiteInput) {
  return (await svc()).createSite(input);
}
export async function createJob(input: JobInput) {
  return (await svc()).createJob(input);
}
export async function updateJob(id: string, input: JobInput) {
  return (await svc()).updateJob(id, input);
}
export async function deleteJob(id: string) {
  return (await svc()).deleteJob(id);
}
export async function assignEmployee(jobId: string, employeeId: string) {
  return (await svc()).assignEmployee(jobId, employeeId);
}
export async function unassignEmployee(jobId: string) {
  return (await svc()).unassignEmployee(jobId);
}
export async function setJobStatus(jobId: string, status: JobStatus) {
  return (await svc()).setJobStatus(jobId, status);
}
export async function createAbsence(input: AbsenceInput) {
  return (await svc()).createAbsence(input);
}
export async function updateAbsence(id: string, input: AbsenceInput) {
  return (await svc()).updateAbsence(id, input);
}
export async function deleteAbsence(id: string) {
  return (await svc()).deleteAbsence(id);
}
