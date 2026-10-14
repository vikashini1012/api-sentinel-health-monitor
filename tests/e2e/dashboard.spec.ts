import { test, expect } from "@playwright/test";

test("dashboard shell renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "API Overview" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Add endpoint/i })).toBeVisible();
});
