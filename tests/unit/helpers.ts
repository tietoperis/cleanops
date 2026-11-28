import type { Employee, Job, Snapshot } from "@/domain/types";

let n = 0;
export const uid = (p = "x") => `${p}-${++n}`;

export function emp(partial: Partial<Employee> & { firstName: string }): Employee {
  return {
    id: partial.id ?? uid("emp"),
    lastName: "Testinen",
    phone: "",
    email: "",
    weeklyContractHours: 37.5,
    skills: [],
    isActive: true,
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

export function job(partial: Partial<Job> & { date: string; startTime: string; endTime: string }): Job {
  return {
    id: partial.id ?? uid("job"),
    siteId: "site-1",
    estimatedHours: Number(partial.endTime.slice(0, 2)) - Number(partial.startTime.slice(0, 2)),
    actualHours: null,
    description: "",
    requiredSkills: [],
    status: "PLANNED",
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

export function snapshot(partial: Partial<Snapshot> = {}): Snapshot {
  return {
    employees: [],
    customers: [{ id: "cust-1", name: "Asiakas", contactPerson: "", phone: "", email: "", createdAt: "" }],
    sites: [{ id: "site-1", customerId: "cust-1", name: "Kohde", address: "Katu 1", city: "Helsinki", notes: "" }],
    jobs: [],
    assignments: [],
    absences: [],
    ...partial,
  };
}

export function assign(s: Snapshot, jobId: string, employeeId: string) {
  s.assignments.push({ id: uid("asg"), jobId, employeeId, createdAt: "" });
}
