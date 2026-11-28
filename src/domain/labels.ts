import type { AbsenceType, JobStatus } from "./types";

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  UNASSIGNED: "Jakamaton",
  PLANNED: "Suunniteltu",
  IN_PROGRESS: "Työn alla",
  COMPLETED: "Valmis",
  CANCELLED: "Peruttu",
};

export const ABSENCE_TYPE_LABELS: Record<AbsenceType, string> = {
  SICK_LEAVE: "Sairauspoissaolo",
  ANNUAL_LEAVE: "Vuosiloma",
  OTHER: "Muu poissaolo",
};

/** Skill catalogue used by forms (free-form skills are also allowed). */
export const SKILL_OPTIONS = [
  "Perussiivous",
  "Ikkunanpesu",
  "Lattianhoito",
  "Hygieniatilat",
  "Erikoissiivous",
  "Rakennussiivous",
] as const;
