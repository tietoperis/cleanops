import { describe, expect, it } from "vitest";
import { jobHours, weeklyHours } from "@/domain/hours";
import { assign, emp, job, snapshot } from "./helpers";

describe("weekly hours & utilization", () => {
  const laura = emp({ firstName: "Laura", weeklyContractHours: 30 });

  it("calculates utilization = hours / contract * 100", () => {
    const s = snapshot({ employees: [laura] });
    const jobs = [
      job({ date: "2026-11-23", startTime: "06:00", endTime: "10:00", status: "COMPLETED" }),
      job({ date: "2026-11-25", startTime: "06:00", endTime: "10:00", status: "IN_PROGRESS" }),
      job({ date: "2026-11-27", startTime: "06:00", endTime: "10:00", status: "PLANNED" }),
    ];
    s.jobs.push(...jobs);
    jobs.forEach((j) => assign(s, j.id, laura.id));
    const h = weeklyHours(s, laura.id, "2026-11-28");
    expect(h.totalHours).toBe(12);
    expect(h.completedHours).toBe(4);
    expect(h.plannedHours).toBe(8);
    expect(h.utilization).toBe(40);
  });

  it("excludes cancelled and unassigned jobs", () => {
    const s = snapshot({ employees: [laura] });
    const cancelled = job({ date: "2026-11-24", startTime: "06:00", endTime: "10:00", status: "CANCELLED" });
    const unassigned = job({ date: "2026-11-24", startTime: "12:00", endTime: "14:00", status: "UNASSIGNED" });
    const ok = job({ date: "2026-11-24", startTime: "15:00", endTime: "17:00" });
    s.jobs.push(cancelled, unassigned, ok);
    assign(s, cancelled.id, laura.id);
    assign(s, ok.id, laura.id);
    expect(weeklyHours(s, laura.id, "2026-11-24").totalHours).toBe(2);
  });

  it("only counts jobs inside the Monday–Sunday week", () => {
    const s = snapshot({ employees: [laura] });
    const sunBefore = job({ date: "2026-11-22", startTime: "06:00", endTime: "10:00" });
    const mon = job({ date: "2026-11-23", startTime: "06:00", endTime: "10:00" });
    const sun = job({ date: "2026-11-29", startTime: "20:00", endTime: "23:00" });
    const nextMon = job({ date: "2026-11-30", startTime: "06:00", endTime: "10:00" });
    s.jobs.push(sunBefore, mon, sun, nextMon);
    [sunBefore, mon, sun, nextMon].forEach((j) => assign(s, j.id, laura.id));
    expect(weeklyHours(s, laura.id, "2026-11-25").totalHours).toBe(7);
  });

  it("never counts a duplicate assignment twice", () => {
    const s = snapshot({ employees: [laura] });
    const j = job({ date: "2026-11-24", startTime: "06:00", endTime: "10:00" });
    s.jobs.push(j);
    assign(s, j.id, laura.id);
    assign(s, j.id, laura.id);
    expect(weeklyHours(s, laura.id, "2026-11-24").totalHours).toBe(4);
  });

  it("uses actual hours only for completed jobs with a recorded value", () => {
    expect(jobHours({ status: "COMPLETED", estimatedHours: 4, actualHours: 3.5 })).toBe(3.5);
    expect(jobHours({ status: "COMPLETED", estimatedHours: 4, actualHours: null })).toBe(4);
    expect(jobHours({ status: "PLANNED", estimatedHours: 4, actualHours: 3.5 })).toBe(4);
  });
});
