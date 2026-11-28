/**
 * Core domain types shared by both execution environments (local + demo).
 * These are plain serialisable objects – no Prisma types leak into the UI.
 */

export const JOB_STATUSES = ["UNASSIGNED", "PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const ABSENCE_TYPES = ["SICK_LEAVE", "ANNUAL_LEAVE", "OTHER"] as const;
export type AbsenceType = (typeof ABSENCE_TYPES)[number];

/** "YYYY-MM-DD" calendar date in Europe/Helsinki. */
export type ISODate = string;
/** "HH:mm" wall-clock time in Europe/Helsinki. */
export type HHMM = string;

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  weeklyContractHours: number;
  skills: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  createdAt: string;
}

export interface Site {
  id: string;
  customerId: string;
  name: string;
  address: string;
  city: string;
  notes: string;
}

export interface Job {
  id: string;
  siteId: string;
  date: ISODate;
  startTime: HHMM;
  endTime: HHMM;
  estimatedHours: number;
  actualHours: number | null;
  description: string;
  requiredSkills: string[];
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
}

export interface JobAssignment {
  id: string;
  jobId: string;
  employeeId: string;
  createdAt: string;
}

export interface Absence {
  id: string;
  employeeId: string;
  absenceType: AbsenceType;
  startDate: ISODate;
  endDate: ISODate;
  notes: string;
  createdAt: string;
}

/** Entire dataset. The MVP works on full snapshots (small data volumes). */
export interface Snapshot {
  employees: Employee[];
  customers: Customer[];
  sites: Site[];
  jobs: Job[];
  assignments: JobAssignment[];
  absences: Absence[];
}

// ---- Inputs ---------------------------------------------------------------

export interface EmployeeInput {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  weeklyContractHours: number;
  skills: string[];
  isActive: boolean;
}

export interface JobInput {
  siteId: string;
  date: ISODate;
  startTime: HHMM;
  endTime: HHMM;
  estimatedHours: number;
  actualHours: number | null;
  description: string;
  requiredSkills: string[];
  status: JobStatus;
  /** Employee to assign (MVP: max one). null = unassigned. */
  employeeId: string | null;
}

export interface AbsenceInput {
  employeeId: string;
  absenceType: AbsenceType;
  startDate: ISODate;
  endDate: ISODate;
  notes: string;
}

export interface CustomerInput {
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
}

export interface SiteInput {
  customerId: string;
  name: string;
  address: string;
  city: string;
  notes: string;
}

// ---- Operation results ----------------------------------------------------

export type OpResult<T = undefined> = { ok: true; data: T; warnings?: string[] } | { ok: false; error: string };
