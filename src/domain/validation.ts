/** Input validation shared by both adapters. Returns Finnish error messages. */
import { isValidDate, isValidTime, spanHours, timeToMinutes } from "./dates";
import {
  ABSENCE_TYPES,
  JOB_STATUSES,
  type AbsenceInput,
  type CustomerInput,
  type EmployeeInput,
  type JobInput,
  type SiteInput,
} from "./types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmployee(input: EmployeeInput): string | null {
  if (!input.firstName?.trim()) return "Etunimi on pakollinen.";
  if (!input.lastName?.trim()) return "Sukunimi on pakollinen.";
  if (input.email && !EMAIL_RE.test(input.email)) return "Sähköpostiosoite on virheellinen.";
  if (!Number.isFinite(input.weeklyContractHours) || input.weeklyContractHours <= 0 || input.weeklyContractHours > 60)
    return "Viikkotuntien tulee olla välillä 0,5–60 h.";
  return null;
}

export function validateJob(input: JobInput): string | null {
  if (!input.siteId) return "Valitse siivouskohde.";
  if (!isValidDate(input.date)) return "Päivämäärä on virheellinen.";
  if (!isValidTime(input.startTime) || !isValidTime(input.endTime)) return "Kellonaika on virheellinen (hh:mm).";
  if (timeToMinutes(input.endTime) <= timeToMinutes(input.startTime))
    return "Päättymisajan tulee olla aloitusajan jälkeen (yön yli meneviä keikkoja ei tueta MVP:ssä).";
  if (!Number.isFinite(input.estimatedHours) || input.estimatedHours <= 0)
    return "Arvioidun keston tulee olla yli 0 h.";
  if (input.estimatedHours > spanHours(input.startTime, input.endTime) + 1e-9)
    return "Arvioitu kesto ei voi ylittää keikan aikaväliä.";
  if (
    input.actualHours != null &&
    (!Number.isFinite(input.actualHours) || input.actualHours < 0 || input.actualHours > 24)
  )
    return "Toteutunut kesto on virheellinen.";
  if (!JOB_STATUSES.includes(input.status)) return "Tila on virheellinen.";
  if ((input.status === "IN_PROGRESS" || input.status === "COMPLETED") && !input.employeeId)
    return "Työn alla tai valmiilla keikalla täytyy olla työntekijä.";
  return null;
}

export function validateAbsence(input: AbsenceInput): string | null {
  if (!input.employeeId) return "Valitse työntekijä.";
  if (!ABSENCE_TYPES.includes(input.absenceType)) return "Poissaolon tyyppi on virheellinen.";
  if (!isValidDate(input.startDate) || !isValidDate(input.endDate)) return "Päivämäärä on virheellinen.";
  if (input.endDate < input.startDate) return "Päättymispäivä ei voi olla ennen alkamispäivää.";
  return null;
}

export function validateCustomer(input: CustomerInput): string | null {
  if (!input.name?.trim()) return "Asiakkaan nimi on pakollinen.";
  if (input.email && !EMAIL_RE.test(input.email)) return "Sähköpostiosoite on virheellinen.";
  return null;
}

export function validateSite(input: SiteInput): string | null {
  if (!input.customerId) return "Valitse asiakas.";
  if (!input.name?.trim()) return "Kohteen nimi on pakollinen.";
  if (!input.address?.trim()) return "Osoite on pakollinen.";
  if (!input.city?.trim()) return "Kaupunki on pakollinen.";
  return null;
}

/**
 * Normalises status vs. assignment consistency:
 *  - assigning an UNASSIGNED job makes it PLANNED,
 *  - removing the employee from a PLANNED job makes it UNASSIGNED.
 */
export function normaliseStatus(status: JobInput["status"], hasEmployee: boolean): JobInput["status"] {
  if (hasEmployee && status === "UNASSIGNED") return "PLANNED";
  if (!hasEmployee && status === "PLANNED") return "UNASSIGNED";
  return status;
}
