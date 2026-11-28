import { expect, test } from "@playwright/test";
import { unassignedJob } from "./helpers";

test.describe("Local mode – SQLite persistence", () => {
  test("assignment survives a reload and can be removed", async ({ page }) => {
    await page.goto("/vuorosuunnittelu");
    await expect(page.getByTestId("demo-indicator")).toHaveCount(0);
    await expect(unassignedJob(page, "18:30–20:30")).toBeVisible();
    const count = await page.getByTestId("unassigned-job").count();

    await unassignedJob(page, "18:30–20:30").getByRole("combobox", { name: "Jaa työntekijälle" }).click();
    await page.getByRole("option", { name: /^Laura Niemi/ }).click();
    await expect(page.getByText("Keikka jaettu: Laura Niemi")).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("unassigned-job")).toHaveCount(count - 1);
    const row = page.getByTestId("assigned-list").locator("li").filter({ hasText: "18:30–20:30" });
    await expect(row).toContainText("Laura Niemi");

    await row.getByRole("button", { name: "Poista jako" }).click();
    await page.getByRole("button", { name: "Poista jako" }).last().click();
    await expect(page.getByText("Työntekijän jako poistettu.")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("unassigned-job")).toHaveCount(count);
  });

  test("creates a job that appears in the job list after reload", async ({ page }) => {
    await page.goto("/keikat");
    await page.getByTestId("new-job").click();
    const form = page.getByTestId("job-form");
    await form.getByRole("combobox", { name: "Siivouskohde" }).click();
    await page.getByRole("option").first().click();
    await form.getByLabel("Kuvaus").fill("E2E-testikeikka");
    await form.getByRole("button", { name: "Lisää keikka" }).click();
    await expect(page.getByText("Keikka lisätty.")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("jobs-table")).toContainText("E2E-testikeikka");
  });
});
