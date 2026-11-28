import { describe, expect, it } from "vitest";
import { weeklyHours } from "@/domain/hours";
import { computeDashboard } from "@/domain/selectors";
import { createCleanOpsService } from "@/domain/service";
import type { JobInput } from "@/domain/types";
import { MemoryRepository } from "@/lib/data/memory-repository";
import { emp, job, snapshot } from "./helpers";

function setup() {
  const a = emp({ id: "emp-a", firstName: "Aino", weeklyContractHours: 20 });
  const b = emp({ id: "emp-b", firstName: "Bertta", weeklyContractHours: 20 });
  const j1 = job({ id: "job-1", date: "2026-11-28", startTime: "08:00", endTime: "12:00", status: "UNASSIGNED" });
  const j2 = job({ id: "job-2", date: "2026-11-28", startTime: "10:00", endTime: "14:00", status: "UNASSIGNED" });
  const repo = new MemoryRepository(snapshot({ employees: [a, b], jobs: [j1, j2] }));
  return { repo, api: createCleanOpsService(repo) };
}

const jobInput = (over: Partial<JobInput> = {}): JobInput => ({
  siteId: "site-1",
  date: "2026-11-28",
  startTime: "15:00",
  endTime: "17:00",
  estimatedHours: 2,
  actualHours: null,
  description: "Testi",
  requiredSkills: [],
  status: "UNASSIGNED",
  employeeId: null,
  ...over,
});

describe("assignment service", () => {
  it("assigns a job, sets status PLANNED and updates hours + dashboard", async () => {
    const { api } = setup();
    expect(computeDashboard(await api.getSnapshot(), "2026-11-28").unassignedJobs).toBe(2);
    const res = await api.assignEmployee("job-1", "emp-a");
    expect(res.ok).toBe(true);
    const s = await api.getSnapshot();
    expect(s.jobs.find((j) => j.id === "job-1")?.status).toBe("PLANNED");
    expect(weeklyHours(s, "emp-a", "2026-11-28").totalHours).toBe(4);
    const d = computeDashboard(s, "2026-11-28");
    expect(d.unassignedJobs).toBe(1);
    expect(d.assignedJobs).toBe(1);
    expect(d.employeesOnShift).toBe(1);
    expect(d.plannedHours).toBe(4);
  });

  it("rejects overlapping assignments in the backend", async () => {
    const { api } = setup();
    await api.assignEmployee("job-1", "emp-a");
    const res = await api.assignEmployee("job-2", "emp-a");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/päällekkäinen/);
    const s = await api.getSnapshot();
    expect(s.assignments.filter((x) => x.employeeId === "emp-a")).toHaveLength(1);
  });

  it("final check prevents simultaneous double booking", async () => {
    const { api } = setup();
    // Both requests were "valid" from the UI's point of view; only one may win.
    const results = await Promise.all([api.assignEmployee("job-1", "emp-a"), api.assignEmployee("job-2", "emp-a")]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("rejects absent and inactive employees", async () => {
    const { api } = setup();
    await api.createAbsence({
      employeeId: "emp-a",
      absenceType: "SICK_LEAVE",
      startDate: "2026-11-28",
      endDate: "2026-11-28",
      notes: "",
    });
    expect((await api.assignEmployee("job-1", "emp-a")).ok).toBe(false);
    const s = await api.getSnapshot();
    const b = s.employees.find((e) => e.id === "emp-b")!;
    await api.updateEmployee("emp-b", { ...b, isActive: false });
    expect((await api.assignEmployee("job-1", "emp-b")).ok).toBe(false);
  });

  it("reassignment recalculates both employees' hours", async () => {
    const { api } = setup();
    await api.assignEmployee("job-1", "emp-a");
    const res = await api.assignEmployee("job-1", "emp-b");
    expect(res.ok && res.data.previousEmployeeId).toBe("emp-a");
    const s = await api.getSnapshot();
    expect(weeklyHours(s, "emp-a", "2026-11-28").totalHours).toBe(0);
    expect(weeklyHours(s, "emp-b", "2026-11-28").totalHours).toBe(4);
    expect(s.assignments.filter((x) => x.jobId === "job-1")).toHaveLength(1);
  });

  it("unassignment returns the job to the unassigned list", async () => {
    const { api } = setup();
    await api.assignEmployee("job-1", "emp-a");
    expect((await api.unassignEmployee("job-1")).ok).toBe(true);
    const s = await api.getSnapshot();
    expect(s.jobs.find((j) => j.id === "job-1")?.status).toBe("UNASSIGNED");
    expect(weeklyHours(s, "emp-a", "2026-11-28").totalHours).toBe(0);
    expect(computeDashboard(s, "2026-11-28").unassignedJobs).toBe(2);
  });

  it("cancelling and deleting jobs updates hours and statistics", async () => {
    const { api } = setup();
    await api.assignEmployee("job-1", "emp-a");
    await api.setJobStatus("job-1", "CANCELLED");
    let s = await api.getSnapshot();
    expect(weeklyHours(s, "emp-a", "2026-11-28").totalHours).toBe(0);
    expect(computeDashboard(s, "2026-11-28").totalJobs).toBe(1);
    expect((await api.assignEmployee("job-1", "emp-b")).ok).toBe(false);
    await api.deleteJob("job-2");
    s = await api.getSnapshot();
    const d = computeDashboard(s, "2026-11-28");
    expect(d.totalJobs).toBe(0);
    expect(d.unassignedJobs).toBe(0);
  });

  it("validates job input and eligibility on create", async () => {
    const { api } = setup();
    expect((await api.createJob(jobInput({ endTime: "14:00" }))).ok).toBe(false);
    const created = await api.createJob(jobInput({ employeeId: "emp-a" }));
    expect(created.ok).toBe(true);
    if (created.ok) expect(created.data.status).toBe("PLANNED");
    // overlapping with the job just created for emp-a
    expect((await api.createJob(jobInput({ startTime: "16:00", endTime: "18:00", employeeId: "emp-a" }))).ok).toBe(
      false,
    );
  });

  it("warns about – but never auto-resolves – jobs affected by a new absence", async () => {
    const { api } = setup();
    await api.assignEmployee("job-1", "emp-a");
    const res = await api.createAbsence({
      employeeId: "emp-a",
      absenceType: "ANNUAL_LEAVE",
      startDate: "2026-11-27",
      endDate: "2026-11-29",
      notes: "",
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.warnings).toHaveLength(1);
    const s = await api.getSnapshot();
    expect(s.assignments.find((x) => x.jobId === "job-1")?.employeeId).toBe("emp-a");
  });

  it("blocks deleting an employee with jobs", async () => {
    const { api } = setup();
    await api.assignEmployee("job-1", "emp-a");
    expect((await api.deleteEmployee("emp-a")).ok).toBe(false);
    expect((await api.deleteEmployee("emp-b")).ok).toBe(true);
  });

  it("rolls back a failed transaction", async () => {
    const { repo } = setup();
    await expect(
      repo.transaction(async (tx) => {
        await tx.deleteJob("job-1");
        throw new Error("boom");
      }),
    ).rejects.toThrow();
    expect((await repo.getSnapshot()).jobs).toHaveLength(2);
  });
});
