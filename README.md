# CleanOps

Workforce management and shift scheduling MVP for cleaning companies. The UI is in Finnish, and all dates and times use Europe/Helsinki.

The core feature is **intelligent job assignment**. Each unassigned cleaning job gets an employee dropdown that lists **only eligible employees**. The list is ranked by weekly contract-hour utilization, lowest first:

```
utilization % = (weekly planned + in-progress + completed hours) / weekly contract hours × 100
```

> This is an MVP and demonstration project, not a production application. There is no authentication, no multi-tenancy and no production infrastructure.

---

**Demo link**:

https://cleanops-theta.vercel.app

---

## Two environments, one codebase

| | **Local application** | **Vercel demo** |
|---|---|---|
| Mode | `NEXT_PUBLIC_APP_MODE=local` (default) | `NEXT_PUBLIC_APP_MODE=demo` |
| Data | SQLite via Prisma (`prisma/dev.db`) | In-memory store in the browser |
| Persistence | Survives refresh and restart | Resets on page reload (and with **Palauta demo**) |
| Business logic | `src/domain/service.ts`, run **on the server** in server actions | The same `src/domain/service.ts`, run **in the browser** |
| UI | Shared | Shared, plus a **DEMO** badge and reset button |

```
            UI (React pages + components)  ── identical in both modes
                         │  useData() → CleanOpsApi
          ┌──────────────┴──────────────┐
   local: server actions          demo: in-browser API
   (src/server/actions.ts)        (src/lib/data/demo-api.ts)
          │                              │
          └──► createCleanOpsService(repo) ◄──┘   shared business rules
                 │                     │
      PrismaRepository           MemoryRepository     ← both implement Repository
      (SQLite)                   (browser memory)        (src/domain/repository.ts)
```

How the demo stays independent of SQLite:

- The mode is chosen at build time with `NEXT_PUBLIC_APP_MODE`. In demo mode the client never calls a server action.
- Server actions load Prisma with a lazy `import()` and refuse to run in demo mode. Nothing related to SQLite is ever initialized. The demo build has no Prisma code in its client bundles, and a demo server runs without any database file.
- The demo seed is generated in the browser from the viewer's current date, so the sample week always looks current.

---

## Getting started (local application)

Requirements: Node.js 20+ and npm.

### A. Install dependencies

```bash
npm install
```

### B/C. Create and seed the SQLite database

```bash
cp .env.example .env
```

```bash
npm run setup
```

`setup` runs `prisma generate`, then `prisma migrate deploy` (which creates `prisma/dev.db` from `prisma/migrations`), then `prisma db seed`.

Other database commands:

| Command | What it does |
|---|---|
| `npm run db:seed` | Replaces all data with fresh sample data. Dates are relative to today, so re-run it on a later day to get a "live" week again. |
| `npm run db:migrate` | Creates a new migration after you change `prisma/schema.prisma` |
| `npm run db:reset` | Drops the database, re-applies migrations and re-seeds |

### B. Start the application

```bash
npm run dev
```

Open http://localhost:3000. Data is stored in `prisma/dev.db` and survives refreshes and restarts.

Production-style run: `npm run build && npm start`.

---

## Demo mode

### E. Start demo mode locally

```bash
npm run dev:demo
```

This needs no database. Only one `next dev` can run per project folder at a time, so stop the local dev server first.

Production-style: `npm run build:demo && npm run start:demo`.

### F. Deploy the demo to Vercel

The repository includes a `vercel.json` whose build command is `npm run build:demo`. That script sets `NEXT_PUBLIC_APP_MODE=demo` itself.

1. Push the repository to GitHub, GitLab or Bitbucket.
2. In Vercel, choose **Add New → Project** and import the repository. The framework is detected as Next.js.
3. Deploy. You do not need to set any environment variables, and `DATABASE_URL` is **not** needed.

Or use the CLI:

```bash
npx vercel --prod
```

`build:demo` still runs `prisma generate`. That step only generates TypeScript client code so the shared codebase type-checks. It never connects to a database.

The deployed demo shows a **DEMO** badge and a **Palauta demo** (reset) button. Every page reload starts again from the seed data.

---

## D. Tests

```bash
npm test
```

This runs the unit tests (Vitest, 66 tests) for the business logic: utilization calculation, employee ranking, availability filtering, absence filtering, overlap prevention, assign, reassign and unassign, hour recalculation, cancelled-job handling, dashboard statistics, Helsinki time zone and DST handling, concurrent-assignment protection, and seed-data validity for every weekday.

```bash
npx playwright install chromium
```

```bash
npm run test:e2e
```

These are the end-to-end tests (Playwright). They build and start **both** environments:

- **demo** (port 3101): the main scheduling workflow. It checks ranking order, assigning, reassigning (both employees' hours are recalculated), unassigning with confirmation, dashboard KPIs, Reset Demo, absence exclusion, and reset on reload.
- **local** (port 3100): SQLite persistence. Assignments and new jobs survive a reload. It uses a throwaway database `prisma/e2e.db` that is recreated on every run, so it never touches `dev.db`.

---

## Features

- **Dashboard**: a date selector (default today) and KPI cards: Päivän keikat, Jaetut keikat, Jakamattomat keikat, Työvuorossa olevat, Poissaolot and Päivän suunnitellut työtunnit. Below them are the unassigned jobs with assignment dropdowns, today's employees and their status, today's absences, weekly utilization, and absence-conflict alerts. Every number is calculated from the current data.
- **Vuorosuunnittelu**: unassigned jobs (for a day, a week, or all upcoming) with ranked dropdowns. An ⓘ popover explains why an employee is missing from the list. You can change or remove assignments, with confirmation. Includes a weekly utilization panel and an absence-conflict resolution list.
- **Keikat**: create, read, update and delete jobs. Filter by date, status, customer and employee. Each job has a detail view with a status change control and assignment. A new site and customer can be created from the job form.
- **Työntekijät**: create, read, update and delete employees, with skills and an active/inactive flag. Each employee has a detail view showing contract hours, planned, completed and total hours this week, utilization, upcoming assignments and absences.
- **Poissaolot**: create, read, update and delete absences (Sairauspoissaolo, Vuosiloma, Muu poissaolo). Affected jobs are previewed in the form, warned about when saving, and listed for manual resolution. They are never deleted or reassigned automatically.

### Business rules (`src/domain`)

An employee is **eligible** for a job only if all of these hold (`availability.ts`):

1. The employee is active.
2. The employee is not absent on the job date.
3. The employee has no overlapping non-cancelled job. Back-to-back jobs (10–12 and 12–14) are allowed.
4. The employee has enough contract time: weekly hours + job hours ≤ weekly contract hours.
5. The employee has every required skill (case-insensitive).

Weekly hours (`hours.ts`):

- The week runs Monday 00:00 to Sunday 23:59 in Europe/Helsinki.
- Counted statuses are Suunniteltu, Työn alla and Valmis. Peruttu (cancelled) and unassigned jobs are not counted.
- A job counts its estimated duration. The actual duration is used only for completed jobs that have one recorded.
- Each job counts once per employee, even if a duplicate assignment row existed.

Assignment (`service.ts`):

- Every mutation runs in a transaction that re-reads current data and **re-validates availability before saving**. This is the final backend check for simultaneous assignments.
- Writes are serialized: a per-process mutex plus a SQLite transaction locally, and copy-on-write plus a mutex in the demo. A test checks that two parallel assignments of the same employee to overlapping jobs give exactly one success.
- Assigning an unassigned job sets it to *Suunniteltu*. Removing the assignment sets it back to *Jakamaton*.
- Completed and cancelled jobs cannot be reassigned.

---

## Project structure

```
prisma/
  schema.prisma          Prisma models (Employee, Customer, Site, Job, JobAssignment, Absence)
  migrations/            SQL migrations
  seed.ts                Writes the shared seed data into SQLite
src/
  domain/                Pure business logic, shared by both modes, no I/O
    types.ts             Domain types and inputs
    dates.ts             Europe/Helsinki dates, weeks, overlaps, Finnish formatting
    hours.ts             Weekly hours and utilization
    availability.ts      Eligibility, ranking, absence conflicts
    selectors.ts         Dashboard statistics and read models
    validation.ts        Input validation (Finnish messages)
    repository.ts        Shared data-access interface
    service.ts           Business operations (assign, CRUD, …) on top of a Repository
  data/seed.ts           Fictional "CleanOps Demo Oy" dataset, relative to today
  server/                LOCAL ONLY: Prisma client, PrismaRepository, server actions
  lib/data/              MemoryRepository, demo API, React DataProvider (adapter selection)
  lib/mode.ts            APP_MODE / IS_DEMO
  components/
    ui/                  shadcn/ui primitives (Base UI)
    shared/              Badges, utilization bar, selects, dialogs, cards
    features/            Pages and feature components (assign-select.tsx = core control)
    layout/              Sidebar shell, demo badge, data gate
  app/                   Routes: /, /vuorosuunnittelu, /keikat, /keikat/[id], /tyontekijat, /tyontekijat/[id], /poissaolot
tests/
  unit/                  Vitest
  e2e/                   Playwright (demo + local projects)
```

## Sample data: CleanOps Demo Oy

The seed has 10 employees on 20–37.5 h contracts. One of them (Markku) is inactive. There are 5 customers, 8 sites and about 50 jobs across the current week in every status, including 8 unassigned jobs (6 of them today). There are 3 absences: Tiina is sick today and tomorrow, Sari has a training day, and Ville is on annual leave next week.

Weekly hours reproduce the example from the specification:

| Employee | Contract | Hours | Utilization |
|---|---|---|---|
| Laura Niemi | 30 h | 12 h | 40 % |
| Anna Korhonen | 37.5 h | 18 h | 48 % |
| Mikko Virtanen | 37.5 h | 29 h | 77 % |
| Janne Mäkinen | 37.5 h | 34 h | 91 % |

Built-in scenarios to try:

- Today's 18:30–20:30 Kauppakeskus Revontuli job lists Laura, Anna, Mikko and Janne in that order, with lower-utilization employees (Elina 25 %, Pekka 30 %) above them.
- The 08:00–11:00 job excludes Anna and Mikko because of overlapping jobs.
- The window-cleaning job requires *Ikkunanpesu*.
- Janne is excluded from 4 h jobs because he does not have enough contract hours left.
- Tiina is sick but still has a planned job today. This shows up as an absence conflict to resolve.
- A cancelled job assigned to Laura does not count toward her hours.

## MVP decisions and limitations

- **Dates and times are stored as strings**: `YYYY-MM-DD` and `HH:mm`, as Helsinki wall-clock time. This makes scheduling independent of the server's time zone and of DST. Jobs cannot cross midnight. Absences cover whole days, start and end inclusive.
- **Estimated duration** defaults to the job's time span and may be shorter (for example, a break). It cannot exceed the span.
- **Capacity rule**: an assignment may never push an employee over their weekly contract hours. Overtime is not supported in the MVP.
- **Skills** are stored as JSON strings in SQLite, because SQLite has no scalar lists.
- **One employee per job** is enforced by the service. The `JobAssignment` join table (unique on `jobId` + `employeeId`) already supports multi-employee jobs later. Adding a `companyId` to the models would enable company-level separation.
- **Employees with jobs cannot be deleted.** Mark them inactive instead, so history is preserved.
- **Status consistency**: *Työn alla* and *Valmis* require an employee, and *Jakamaton* requires that there is none.
- **Data loading**: pages work on a full data snapshot, which is fine at MVP scale. A larger deployment would use scoped queries.
- **Concurrency**: the per-process mutex assumes a single Node process, which is the local MVP setup.
- `prisma migrate reset` (`npm run db:reset`) is guarded by Prisma when it is run by an AI agent. Run it yourself, or use `npm run db:seed` to refresh the data without dropping the database.
