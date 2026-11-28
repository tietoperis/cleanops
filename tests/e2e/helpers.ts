import { expect, type Locator, type Page } from "@playwright/test";

/** The unassigned job card on the scheduling page that starts at `time`. */
export function unassignedJob(page: Page, time: string): Locator {
  return page.getByTestId("unassigned-job").filter({ hasText: time });
}

/** Opens the employee dropdown of a job card and returns the option labels. */
export async function openAssignOptions(card: Locator): Promise<string[]> {
  await card.getByRole("combobox", { name: "Jaa työntekijälle" }).click();
  const options = card.page().getByRole("option");
  await expect(options.first()).toBeVisible();
  return options.allInnerTexts();
}

export const firstName = (label: string) => label.trim().split(" ")[0];
