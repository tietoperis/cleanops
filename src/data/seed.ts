/**
 * Fictional sample data for "CleanOps Demo Oy".
 *
 * Shared by BOTH environments:
 *  - prisma/seed.ts writes it into SQLite (local mode)
 *  - the demo adapter loads it into browser memory (demo mode)
 *
 * Dates are generated relative to the reference date (today in Helsinki) so
 * the data is always "live": the current week contains completed, ongoing
 * and planned work, and today has unassigned jobs to schedule.
 *
 * Weekly hours are tuned so the ranking example from the spec is visible:
 *   Laura 12/30 h = 40 %, Anna 18/37,5 h = 48 %,
 *   Mikko 29/37,5 h = 77 %, Janne 34/37,5 h = 91 %.
 */
import { addDays, isoWeekday, weekRange } from "../domain/dates";
import type { Absence, Customer, Employee, Job, JobAssignment, JobStatus, Site, Snapshot } from "../domain/types";

export const COMPANY_NAME = "CleanOps Demo Oy";

// Deterministic, valid v4-format UUIDs keep the seed stable between runs.
const id = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${n.toString().padStart(12, "0")}`;

const CREATED = "2026-01-05T08:00:00.000Z";

const EMP = {
  laura: id("e0000000", 1),
  anna: id("e0000000", 2),
  mikko: id("e0000000", 3),
  janne: id("e0000000", 4),
  sari: id("e0000000", 5),
  pekka: id("e0000000", 6),
  tiina: id("e0000000", 7),
  ville: id("e0000000", 8),
  elina: id("e0000000", 9),
  markku: id("e0000000", 10),
} as const;

function employee(
  key: keyof typeof EMP,
  firstName: string,
  lastName: string,
  weeklyContractHours: number,
  skills: string[],
  phone: string,
  isActive = true,
): Employee {
  const email = `${firstName}.${lastName}`.toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/å/g, "a");
  return {
    id: EMP[key],
    firstName,
    lastName,
    phone,
    email: `${email}@cleanops-demo.fi`,
    weeklyContractHours,
    skills,
    isActive,
    createdAt: CREATED,
    updatedAt: CREATED,
  };
}

const employees: Employee[] = [
  employee("laura", "Laura", "Niemi", 30, ["Perussiivous", "Hygieniatilat"], "040 123 4501"),
  employee("anna", "Anna", "Korhonen", 37.5, ["Perussiivous", "Lattianhoito"], "040 123 4502"),
  employee("mikko", "Mikko", "Virtanen", 37.5, ["Perussiivous", "Lattianhoito", "Rakennussiivous"], "040 123 4503"),
  employee("janne", "Janne", "Mäkinen", 37.5, ["Perussiivous", "Ikkunanpesu"], "040 123 4504"),
  employee("sari", "Sari", "Lehtonen", 25, ["Perussiivous", "Hygieniatilat"], "040 123 4505"),
  employee("pekka", "Pekka", "Heikkinen", 20, ["Perussiivous", "Ikkunanpesu", "Lattianhoito"], "040 123 4506"),
  employee("tiina", "Tiina", "Laine", 37.5, ["Perussiivous", "Erikoissiivous"], "040 123 4507"),
  employee("ville", "Ville", "Koskinen", 30, ["Perussiivous", "Rakennussiivous"], "040 123 4508"),
  employee("elina", "Elina", "Järvinen", 32, ["Perussiivous", "Hygieniatilat", "Erikoissiivous"], "040 123 4509"),
  employee("markku", "Markku", "Salminen", 37.5, ["Perussiivous"], "040 123 4510", false),
];

const CUS = {
  aurinko: id("c0000000", 1),
  nordic: id("c0000000", 2),
  merihelmi: id("c0000000", 3),
  revontuli: id("c0000000", 4),
  koivula: id("c0000000", 5),
};

const customers: Customer[] = [
  {
    id: CUS.aurinko,
    name: "As Oy Aurinkokulma",
    contactPerson: "Riitta Hakala",
    phone: "09 555 0101",
    email: "isannoitsija@aurinkokulma.example",
    createdAt: CREATED,
  },
  {
    id: CUS.nordic,
    name: "Nordic Office Center Oy",
    contactPerson: "Jukka Rantanen",
    phone: "09 555 0202",
    email: "facility@nordicoffice.example",
    createdAt: CREATED,
  },
  {
    id: CUS.merihelmi,
    name: "Hotelli Merihelmi",
    contactPerson: "Sanna Peltola",
    phone: "09 555 0303",
    email: "vastaanotto@merihelmi.example",
    createdAt: CREATED,
  },
  {
    id: CUS.revontuli,
    name: "Kauppakeskus Revontuli",
    contactPerson: "Antti Kallio",
    phone: "09 555 0404",
    email: "kiinteisto@revontuli.example",
    createdAt: CREATED,
  },
  {
    id: CUS.koivula,
    name: "Koivulan koulu",
    contactPerson: "Heli Nurmi",
    phone: "09 555 0505",
    email: "rehtori@koivula.example",
    createdAt: CREATED,
  },
];

const SITE = {
  aurinkoA: id("50000000", 1),
  aurinkoB: id("50000000", 2),
  nordicHq: id("50000000", 3),
  nordicPasila: id("50000000", 4),
  merihelmi: id("50000000", 5),
  revontuli: id("50000000", 6),
  revontuliParking: id("50000000", 7),
  koivula: id("50000000", 8),
};

const sites: Site[] = [
  {
    id: SITE.aurinkoA,
    customerId: CUS.aurinko,
    name: "Aurinkokulma A-talo",
    address: "Kalliolanrinne 4",
    city: "Helsinki",
    notes: "Avain isännöitsijän lokerosta.",
  },
  {
    id: SITE.aurinkoB,
    customerId: CUS.aurinko,
    name: "Aurinkokulma B-talo",
    address: "Kalliolanrinne 6",
    city: "Helsinki",
    notes: "",
  },
  {
    id: SITE.nordicHq,
    customerId: CUS.nordic,
    name: "Pääkonttori, Keilaniemi",
    address: "Keilaranta 21",
    city: "Espoo",
    notes: "Kulkukortti vartijalta.",
  },
  {
    id: SITE.nordicPasila,
    customerId: CUS.nordic,
    name: "Toimisto Pasila",
    address: "Ratapihantie 13",
    city: "Helsinki",
    notes: "",
  },
  {
    id: SITE.merihelmi,
    customerId: CUS.merihelmi,
    name: "Hotelli Merihelmi",
    address: "Merisatamanranta 2",
    city: "Helsinki",
    notes: "Huoneiden luovutus klo 12.",
  },
  {
    id: SITE.revontuli,
    customerId: CUS.revontuli,
    name: "Kauppakeskus Revontuli",
    address: "Tikkurilantie 44",
    city: "Vantaa",
    notes: "Lattianhoito aukioloaikojen ulkopuolella.",
  },
  {
    id: SITE.revontuliParking,
    customerId: CUS.revontuli,
    name: "Revontuli pysäköintihalli",
    address: "Tikkurilantie 46",
    city: "Vantaa",
    notes: "",
  },
  {
    id: SITE.koivula,
    customerId: CUS.koivula,
    name: "Koivulan koulu",
    address: "Koivulantie 8",
    city: "Vantaa",
    notes: "Iltasiivous oppituntien jälkeen.",
  },
];

type Slot = { start: string; end: string };

const DESCRIPTIONS: Record<string, string> = {
  [SITE.aurinkoA]: "Porraskäytävien ja yleisten tilojen siivous",
  [SITE.aurinkoB]: "Porraskäytävien siivous ja saunatilat",
  [SITE.nordicHq]: "Toimistosiivous, keittiöt ja neuvotteluhuoneet",
  [SITE.nordicPasila]: "Toimistosiivous ja roska-astioiden tyhjennys",
  [SITE.merihelmi]: "Hotellihuoneiden loppusiivous",
  [SITE.revontuli]: "Käytävien ja asiakas-WC:iden siivous",
  [SITE.revontuliParking]: "Pysäköintihallin roskien keruu ja hissiaulat",
  [SITE.koivula]: "Luokkatilojen ja käytävien iltasiivous",
};
const SITE_ROTATION = [
  SITE.nordicHq,
  SITE.aurinkoA,
  SITE.merihelmi,
  SITE.koivula,
  SITE.nordicPasila,
  SITE.revontuli,
  SITE.aurinkoB,
  SITE.revontuliParking,
];

/**
 * Builds the full sample dataset relative to `today` (YYYY-MM-DD, Helsinki).
 */
export function buildSeedData(today: string): Snapshot {
  const { start: monday } = weekRange(today);
  const todayIdx = isoWeekday(today) - 1; // 0 = Monday
  const jobs: Job[] = [];
  const assignments: JobAssignment[] = [];
  let jobN = 0;
  let asgN = 0;

  const addJob = (
    siteId: string,
    date: string,
    slot: Slot,
    status: JobStatus,
    opts: {
      employeeId?: string;
      hours?: number;
      actualHours?: number;
      requiredSkills?: string[];
      description?: string;
    } = {},
  ) => {
    jobN += 1;
    const [sh, sm] = slot.start.split(":").map(Number);
    const [eh, em] = slot.end.split(":").map(Number);
    const span = (eh * 60 + em - sh * 60 - sm) / 60;
    const job: Job = {
      id: id("a0000000", jobN),
      siteId,
      date,
      startTime: slot.start,
      endTime: slot.end,
      estimatedHours: opts.hours ?? span,
      actualHours: opts.actualHours ?? null,
      description: opts.description ?? DESCRIPTIONS[siteId],
      requiredSkills: opts.requiredSkills ?? [],
      status,
      createdAt: CREATED,
      updatedAt: CREATED,
    };
    jobs.push(job);
    if (opts.employeeId) {
      asgN += 1;
      assignments.push({ id: id("b0000000", asgN), jobId: job.id, employeeId: opts.employeeId, createdAt: CREATED });
    }
    return job;
  };

  // ---- Absences -----------------------------------------------------------
  const tomorrow = addDays(today, 1);
  const nextMonday = addDays(monday, 7);
  const absences: Absence[] = [
    {
      id: id("d0000000", 1),
      employeeId: EMP.tiina,
      absenceType: "SICK_LEAVE",
      startDate: today,
      endDate: addDays(today, 1),
      notes: "Ilmoitti sairastumisesta aamulla puhelimitse.",
      createdAt: CREATED,
    },
    {
      id: id("d0000000", 2),
      employeeId: EMP.ville,
      absenceType: "ANNUAL_LEAVE",
      startDate: nextMonday,
      endDate: addDays(nextMonday, 4),
      notes: "Talviloma.",
      createdAt: CREATED,
    },
    {
      id: id("d0000000", 3),
      employeeId: EMP.sari,
      absenceType: "OTHER",
      startDate: tomorrow,
      endDate: tomorrow,
      notes: "Koulutuspäivä.",
      createdAt: CREATED,
    },
  ];
  const isAbsent = (employeeId: string, date: string) =>
    absences.some((a) => a.employeeId === employeeId && date >= a.startDate && date <= a.endDate);

  // ---- Today's assigned jobs (fixed times so overlaps are demonstrable) -----
  type TodayJob = { slot: Slot; status: JobStatus; site: string };
  const todayPlan: Partial<Record<keyof typeof EMP, TodayJob[]>> = {
    mikko: [
      { slot: { start: "06:00", end: "09:00" }, status: "COMPLETED", site: SITE.nordicPasila },
      { slot: { start: "10:00", end: "13:00" }, status: "IN_PROGRESS", site: SITE.revontuli },
    ],
    anna: [{ slot: { start: "07:00", end: "11:00" }, status: "IN_PROGRESS", site: SITE.nordicHq }],
    janne: [{ slot: { start: "15:00", end: "18:00" }, status: "PLANNED", site: SITE.aurinkoA }],
    // Tiina is on sick leave today → this creates an absence conflict to resolve.
    tiina: [{ slot: { start: "08:00", end: "12:00" }, status: "PLANNED", site: SITE.merihelmi }],
  };

  // Remaining weekly hours per employee, as job durations spread over the week.
  const weekPlan: Record<keyof typeof EMP, number[]> = {
    laura: [4, 4, 4], // 12 h
    anna: [4, 4, 3, 3], // + 4 today = 18 h
    mikko: [4, 4, 4, 4, 4, 3], // + 6 today = 29 h
    janne: [4, 4, 4, 4, 4, 4, 4, 3], // + 3 today = 34 h
    sari: [4, 4, 3], // 11 h (one completed job recorded as 3,5 h actual)
    pekka: [3, 3], // 6 h
    tiina: [4, 4, 4, 3, 3], // + 4 today = 22 h
    ville: [4, 4, 4, 3], // 15 h
    elina: [4, 4], // 8 h
    markku: [], // inactive
  };

  const DAY_SLOTS: Slot[] = [
    { start: "06:00", end: "10:00" },
    { start: "11:00", end: "15:00" },
  ];

  let rotation = 0;
  for (const key of Object.keys(EMP) as (keyof typeof EMP)[]) {
    const employeeId = EMP[key];
    for (const t of todayPlan[key] ?? []) addJob(t.site, today, t.slot, t.status, { employeeId });

    // Distribute remaining durations over the other days of this week.
    const days = [0, 1, 2, 3, 4, 5, 6]
      .filter((d) => d !== todayIdx)
      .map((d) => addDays(monday, d))
      .filter((date) => !isAbsent(employeeId, date));
    const durations = [...weekPlan[key]];
    let completedOnce = false;
    for (let slotIdx = 0; durations.length && slotIdx < DAY_SLOTS.length; slotIdx++) {
      for (const date of days) {
        const hours = durations.shift();
        if (hours === undefined) break;
        const slot = DAY_SLOTS[slotIdx];
        const startH = Number(slot.start.slice(0, 2));
        const end = `${String(startH + hours).padStart(2, "0")}:00`;
        const status: JobStatus = date < today ? "COMPLETED" : "PLANNED";
        const site = SITE_ROTATION[rotation++ % SITE_ROTATION.length];
        // Sari: one completed job has an explicitly recorded actual duration.
        const actualHours = key === "sari" && status === "COMPLETED" && !completedOnce ? hours - 0.5 : undefined;
        if (actualHours !== undefined) completedOnce = true;
        addJob(site, date, { start: slot.start, end }, status, { employeeId, actualHours });
      }
    }
  }

  // A cancelled job (assigned to Laura) – must NOT count towards her hours.
  addJob(SITE.koivula, today, { start: "16:00", end: "20:00" }, "CANCELLED", {
    employeeId: EMP.laura,
    description: "Iltasiivous – asiakas perui (koulun tapahtuma)",
  });

  // ---- Unassigned jobs to schedule ----------------------------------------
  addJob(SITE.nordicHq, today, { start: "08:00", end: "11:00" }, "UNASSIGNED", {
    description: "Lisätilaus: neuvottelukerroksen siivous ennen asiakastilaisuutta",
  });
  addJob(SITE.aurinkoB, today, { start: "12:00", end: "14:00" }, "UNASSIGNED");
  addJob(SITE.nordicPasila, today, { start: "09:00", end: "13:00" }, "UNASSIGNED", {
    description: "Ikkunanpesu, katutason ikkunat",
    requiredSkills: ["Ikkunanpesu"],
  });
  addJob(SITE.merihelmi, today, { start: "13:00", end: "16:00" }, "UNASSIGNED", {
    description: "Hotellihuoneiden loppusiivous (sairastuneen tilalle)",
  });
  addJob(SITE.revontuli, today, { start: "18:30", end: "20:30" }, "UNASSIGNED", {
    description: "Aukioloajan jälkeinen pikasiivous",
  });
  addJob(SITE.revontuli, today, { start: "21:00", end: "23:00" }, "UNASSIGNED", {
    description: "Lattioiden koneellinen pesu",
    requiredSkills: ["Lattianhoito"],
  });
  addJob(SITE.koivula, tomorrow, { start: "16:00", end: "20:00" }, "UNASSIGNED");
  addJob(SITE.revontuliParking, addDays(today, 2), { start: "06:00", end: "09:00" }, "UNASSIGNED", {
    description: "Pysäköintihallin kevätsiivous – erikoispesu",
    requiredSkills: ["Erikoissiivous"],
  });

  return { employees, customers, sites, jobs, assignments, absences };
}

export const SEED_IDS = { EMP, CUS, SITE };
