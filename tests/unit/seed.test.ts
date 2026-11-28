import { describe, expect, it } from "vitest";
import { findAbsenceConflicts, overlappingJobs, rankEligibleEmployees } from "@/domain/availability";
import { addDays } from "@/domain/dates";
import { weeklyHours } from "@/domain/hours";
import { unassignedJobs } from "@/domain/selectors";
import { buildSeedData, SEED_IDS } from "@/data/seed";

// Check the seed for every weekday so the demo works whatever day it is opened.
const days = Array.from({ length: 7 }, (_, i) => addDays("2026-11-23", i));

describe.each(days)("seed data relative to %s", (today) => {
  const s = buildSeedData(today);

  it("meets the volume requirements", () => {
    expect(s.employees.length).toBeGreaterThanOrEqual(10);
    expect(s.customers.length).toBeGreaterThanOrEqual(5);
    expect(s.jobs.length).toBeGreaterThanOrEqual(15);
    expect(s.absences.length).toBeGreaterThanOrEqual(2);
    expect(unassignedJobs(s).length).toBeGreaterThanOrEqual(5);
    expect(new Set(s.jobs.map((j) => j.status))).toEqual(
      new Set(["UNASSIGNED", "PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
    );
  });

  it("reproduces the spec utilization example", () => {
    const u = (k: keyof typeof SEED_IDS.EMP) => Math.round(weeklyHours(s, SEED_IDS.EMP[k], today).utilization);
    expect([u("laura"), u("anna"), u("mikko"), u("janne")]).toEqual([40, 48, 77, 91]);
  });

  it("has no overlapping assignments", () => {
    for (const a of s.assignments) {
      const j = s.jobs.find((x) => x.id === a.jobId)!;
      expect(overlappingJobs(s, a.employeeId, j)).toEqual([]);
    }
  });

  it("only has the intended absence conflict (Tiina today)", () => {
    const conflicts = findAbsenceConflicts(s);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].employee.firstName).toBe("Tiina");
  });

  it("offers ranked employees for today's unassigned jobs", () => {
    const evening = s.jobs.find((j) => j.date === today && j.startTime === "18:30")!;
    const names = rankEligibleEmployees(s, evening).map((r) => r.employee.firstName);
    expect(names).toEqual(expect.arrayContaining(["Laura", "Anna", "Mikko", "Janne"]));
    expect(names.indexOf("Laura")).toBeLessThan(names.indexOf("Anna"));
    expect(names.indexOf("Anna")).toBeLessThan(names.indexOf("Mikko"));
    expect(names.indexOf("Mikko")).toBeLessThan(names.indexOf("Janne"));
    expect(names).not.toContain("Tiina"); // sick
    expect(names).not.toContain("Markku"); // inactive
  });
});
