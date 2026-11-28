import { describe, expect, it } from "vitest";
import { checkEligibility, findAbsenceConflicts, rankEligibleEmployees } from "@/domain/availability";
import type { Snapshot } from "@/domain/types";
import { assign, emp, job, snapshot } from "./helpers";

/** Gives an employee exactly `hours` of PLANNED work on Monday–Friday of the week. */
function withHours(s: Snapshot, employeeId: string, hours: number) {
  const days = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"];
  let left = hours;
  let i = 0;
  while (left > 0) {
    const h = Math.min(4, left);
    const j = job({
      date: days[i % 5],
      startTime: i < 5 ? "06:00" : "11:00",
      endTime: i < 5 ? "10:00" : "15:00",
      estimatedHours: h,
    });
    s.jobs.push(j);
    assign(s, j.id, employeeId);
    left -= h;
    i++;
  }
}

describe("employee ranking (spec example)", () => {
  it("orders Laura, Anna, Mikko, Janne by utilization ascending", () => {
    const janne = emp({ firstName: "Janne", weeklyContractHours: 37.5 });
    const mikko = emp({ firstName: "Mikko", weeklyContractHours: 37.5 });
    const anna = emp({ firstName: "Anna", weeklyContractHours: 37.5 });
    const laura = emp({ firstName: "Laura", weeklyContractHours: 30 });
    const s = snapshot({ employees: [janne, mikko, anna, laura] });
    withHours(s, laura.id, 12);
    withHours(s, anna.id, 18);
    withHours(s, mikko.id, 29);
    withHours(s, janne.id, 34);
    const target = job({ date: "2026-11-28", startTime: "18:00", endTime: "20:00", status: "UNASSIGNED" });
    s.jobs.push(target);

    const ranked = rankEligibleEmployees(s, target);
    expect(ranked.map((r) => r.employee.firstName)).toEqual(["Laura", "Anna", "Mikko", "Janne"]);
    expect(ranked.map((r) => Math.round(r.hours.utilization))).toEqual([40, 48, 77, 91]);
  });
});

describe("availability filtering", () => {
  const base = () => {
    const a = emp({ firstName: "A" });
    const s = snapshot({ employees: [a] });
    const target = job({ date: "2026-11-28", startTime: "08:00", endTime: "11:00", status: "UNASSIGNED" });
    s.jobs.push(target);
    return { a, s, target };
  };

  it("excludes inactive employees", () => {
    const { a, s, target } = base();
    a.isActive = false;
    expect(checkEligibility(s, a, target).reasons).toContain("INACTIVE");
    expect(rankEligibleEmployees(s, target)).toHaveLength(0);
  });

  it("excludes employees absent on the job date", () => {
    const { a, s, target } = base();
    s.absences.push({
      id: "abs",
      employeeId: a.id,
      absenceType: "SICK_LEAVE",
      startDate: "2026-11-27",
      endDate: "2026-11-28",
      notes: "",
      createdAt: "",
    });
    expect(checkEligibility(s, a, target).reasons).toEqual(["ABSENT"]);
    expect(rankEligibleEmployees(s, target)).toHaveLength(0);
  });

  it("allows employees whose absence is on other days", () => {
    const { a, s, target } = base();
    s.absences.push({
      id: "abs",
      employeeId: a.id,
      absenceType: "OTHER",
      startDate: "2026-11-29",
      endDate: "2026-11-30",
      notes: "",
      createdAt: "",
    });
    expect(checkEligibility(s, a, target).eligible).toBe(true);
  });

  it("excludes overlapping jobs but ignores cancelled ones", () => {
    const { a, s, target } = base();
    const other = job({ date: "2026-11-28", startTime: "10:00", endTime: "12:00" });
    s.jobs.push(other);
    assign(s, other.id, a.id);
    expect(checkEligibility(s, a, target).reasons).toEqual(["OVERLAP"]);
    other.status = "CANCELLED";
    expect(checkEligibility(s, a, target).eligible).toBe(true);
  });

  it("allows back-to-back jobs", () => {
    const { a, s, target } = base();
    const other = job({ date: "2026-11-28", startTime: "11:00", endTime: "12:00" });
    s.jobs.push(other);
    assign(s, other.id, a.id);
    expect(checkEligibility(s, a, target).eligible).toBe(true);
  });

  it("excludes employees without enough contract hours left", () => {
    const { a, s, target } = base();
    a.weeklyContractHours = 20;
    withHours(s, a.id, 18); // 18 + 3 = 21 > 20
    expect(checkEligibility(s, a, target).reasons).toEqual(["NO_CAPACITY"]);
    a.weeklyContractHours = 21; // exactly full is allowed
    expect(checkEligibility(s, a, target).eligible).toBe(true);
  });

  it("requires all required skills (case-insensitive)", () => {
    const { a, s, target } = base();
    target.requiredSkills = ["Ikkunanpesu"];
    expect(checkEligibility(s, a, target).reasons).toEqual(["MISSING_SKILLS"]);
    a.skills = ["ikkunanpesu"];
    expect(checkEligibility(s, a, target).eligible).toBe(true);
  });

  it("does not count the job itself when re-validating an existing assignment", () => {
    const { a, s, target } = base();
    a.weeklyContractHours = 3;
    assign(s, target.id, a.id);
    target.status = "PLANNED";
    expect(checkEligibility(s, a, target).eligible).toBe(true);
  });

  it("reports open assigned jobs that conflict with an absence", () => {
    const { a, s } = base();
    const planned = job({ date: "2026-11-28", startTime: "12:00", endTime: "14:00" });
    const done = job({ date: "2026-11-28", startTime: "06:00", endTime: "07:00", status: "COMPLETED" });
    s.jobs.push(planned, done);
    assign(s, planned.id, a.id);
    assign(s, done.id, a.id);
    s.absences.push({
      id: "abs",
      employeeId: a.id,
      absenceType: "SICK_LEAVE",
      startDate: "2026-11-28",
      endDate: "2026-11-28",
      notes: "",
      createdAt: "",
    });
    expect(findAbsenceConflicts(s).map((c) => c.job.id)).toEqual([planned.id]);
  });
});
