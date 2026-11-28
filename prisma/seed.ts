/**
 * Seeds the local SQLite database with the same fictional data used by the
 * demo. Dates are relative to today (Europe/Helsinki), so re-run
 * `npm run db:reset` to refresh the sample week.
 */
import { PrismaClient } from "@prisma/client";
import { buildSeedData, COMPANY_NAME } from "../src/data/seed";
import { helsinkiToday } from "../src/domain/dates";

const prisma = new PrismaClient();

async function main() {
  const today = helsinkiToday();
  const data = buildSeedData(today);

  await prisma.$transaction([
    prisma.jobAssignment.deleteMany(),
    prisma.absence.deleteMany(),
    prisma.job.deleteMany(),
    prisma.site.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.employee.deleteMany(),
  ]);

  await prisma.employee.createMany({
    data: data.employees.map((e) => ({
      ...e,
      skills: JSON.stringify(e.skills),
      createdAt: new Date(e.createdAt),
      updatedAt: new Date(e.updatedAt),
    })),
  });
  await prisma.customer.createMany({
    data: data.customers.map((c) => ({ ...c, createdAt: new Date(c.createdAt) })),
  });
  await prisma.site.createMany({ data: data.sites });
  await prisma.job.createMany({
    data: data.jobs.map((j) => ({
      ...j,
      requiredSkills: JSON.stringify(j.requiredSkills),
      createdAt: new Date(j.createdAt),
      updatedAt: new Date(j.updatedAt),
    })),
  });
  await prisma.jobAssignment.createMany({
    data: data.assignments.map((a) => ({ ...a, createdAt: new Date(a.createdAt) })),
  });
  await prisma.absence.createMany({
    data: data.absences.map((a) => ({ ...a, createdAt: new Date(a.createdAt) })),
  });

  console.log(
    `${COMPANY_NAME}: ${data.employees.length} työntekijää, ${data.customers.length} asiakasta, ` +
      `${data.sites.length} kohdetta, ${data.jobs.length} keikkaa, ${data.absences.length} poissaoloa (viite: ${today}).`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
