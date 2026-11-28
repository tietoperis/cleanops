import { expect, test } from "@playwright/test";
import { firstName, openAssignOptions, unassignedJob } from "./helpers";

test.describe("Demo mode – main scheduling workflow", () => {
  test("rank, assign, reassign, unassign and reset", async ({ page }) => {
    await page.goto("/vuorosuunnittelu");
    await expect(page.getByTestId("demo-indicator")).toBeVisible();

    const list = page.getByTestId("unassigned-list");
    await expect(unassignedJob(page, "18:30–20:30")).toBeVisible();
    const initialCount = await list.getByTestId("unassigned-job").count();
    expect(initialCount).toBeGreaterThanOrEqual(5);

    // 1. Ranking: lowest weekly utilization first (spec example order).
    const card = unassignedJob(page, "18:30–20:30");
    const labels = await openAssignOptions(card);
    const names = labels.map(firstName);
    for (const n of ["Laura", "Anna", "Mikko", "Janne"]) expect(names).toContain(n);
    expect(names.indexOf("Laura")).toBeLessThan(names.indexOf("Anna"));
    expect(names.indexOf("Anna")).toBeLessThan(names.indexOf("Mikko"));
    expect(names.indexOf("Mikko")).toBeLessThan(names.indexOf("Janne"));
    expect(labels.find((l) => l.startsWith("Laura"))).toContain("12 h / 30 h – 40 %");
    // Sick (Tiina) and inactive (Markku) employees are never offered.
    expect(names).not.toContain("Tiina");
    expect(names).not.toContain("Markku");

    // 2. Assign to Laura.
    await page.getByRole("option", { name: /^Laura Niemi/ }).click();
    await expect(page.getByText("Keikka jaettu: Laura Niemi")).toBeVisible();
    await expect(list.getByTestId("unassigned-job")).toHaveCount(initialCount - 1);
    await expect(page.getByTestId("workload")).toContainText("14 h / 30 h");

    // 3. Reassign from the assigned list to Anna → both employees recalculated.
    const assignedRow = page.getByTestId("assigned-list").locator("li").filter({ hasText: "18:30–20:30" });
    await assignedRow.getByRole("combobox", { name: "Jaa työntekijälle" }).click();
    await page.getByRole("option", { name: /^Anna Korhonen/ }).click();
    await expect(page.getByText("Keikka siirretty: Laura Niemi → Anna Korhonen")).toBeVisible();
    await expect(page.getByTestId("workload")).toContainText("12 h / 30 h");
    await expect(page.getByTestId("workload")).toContainText("20 h / 37,5 h");

    // 4. Remove the assignment (with confirmation) → back to unassigned.
    await assignedRow.getByRole("button", { name: "Poista jako" }).click();
    await page.getByRole("button", { name: "Poista jako" }).last().click();
    await expect(page.getByText("Työntekijän jako poistettu.")).toBeVisible();
    await expect(list.getByTestId("unassigned-job")).toHaveCount(initialCount);

    // 5. Dashboard statistics follow the data.
    await unassignedJob(page, "18:30–20:30").getByRole("combobox", { name: "Jaa työntekijälle" }).click();
    await page.getByRole("option").first().click();
    await page.getByRole("link", { name: "Dashboard" }).first().click();
    await expect(page.getByTestId("kpi-unassigned-value")).toHaveText(String(initialCount - 1));

    // 6. Reset demo restores the seed.
    await page.getByTestId("reset-demo").click();
    await page.getByRole("button", { name: "Palauta" }).click();
    await expect(page.getByTestId("kpi-unassigned-value")).toHaveText(String(initialCount));
  });

  test("absence excludes employee and flags existing jobs", async ({ page }) => {
    await page.goto("/poissaolot");
    // Seeded conflict: Tiina is sick but still has a job today.
    await expect(page.getByTestId("absence-conflicts")).toContainText("Tiina Laine");

    await page.goto("/vuorosuunnittelu");
    const labels = await openAssignOptions(unassignedJob(page, "18:30–20:30"));
    expect(labels.map(firstName)).toContain("Elina");
    await page.keyboard.press("Escape");

    // Add an absence for Elina today → she disappears from the dropdown.
    await page.goto("/poissaolot");
    await page.getByTestId("new-absence").click();
    await page.getByRole("combobox", { name: "Työntekijä" }).click();
    await page.getByRole("option", { name: "Elina Järvinen" }).click();
    await page.getByRole("button", { name: "Lisää poissaolo" }).click();
    await expect(page.getByText("Poissaolo lisätty.")).toBeVisible();
    await expect(page.getByTestId("absences-table")).toContainText("Elina Järvinen");

    await page.getByRole("link", { name: "Vuorosuunnittelu" }).first().click();
    const after = await openAssignOptions(unassignedJob(page, "18:30–20:30"));
    expect(after.map(firstName)).not.toContain("Elina");
  });

  test("demo data resets on reload", async ({ page }) => {
    await page.goto("/vuorosuunnittelu");
    await expect(unassignedJob(page, "18:30–20:30")).toBeVisible();
    const count = await page.getByTestId("unassigned-job").count();
    await unassignedJob(page, "18:30–20:30").getByRole("combobox", { name: "Jaa työntekijälle" }).click();
    await page.getByRole("option").first().click();
    await expect(page.getByTestId("unassigned-job")).toHaveCount(count - 1);
    await page.reload();
    await expect(page.getByTestId("unassigned-job")).toHaveCount(count);
  });
});
