import { test, expect } from "@playwright/test";

test("dashboard shell renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "API Overview" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Add endpoint/i })).toBeVisible();
});

test("registering an endpoint and pausing scheduled checks", async ({ page }) => {
  let endpoints: Array<Record<string, unknown>> = [];

  await page.route("**/api/endpoints**", async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());

    if (method === "GET" && url.pathname === "/api/endpoints") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(endpoints) });
    }
    if (method === "POST" && url.pathname === "/api/endpoints") {
      const input = request.postDataJSON();
      const endpoint = { id: "endpoint-1", ...input, createdAt: new Date().toISOString(), checks: [] };
      endpoints = [endpoint];
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(endpoint) });
    }
    if (method === "PUT" && url.pathname === "/api/endpoints/endpoint-1") {
      const input = request.postDataJSON();
      endpoints = endpoints.map((endpoint) => ({ ...endpoint, ...input }));
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(endpoints[0]) });
    }
    if (method === "DELETE" && url.pathname === "/api/endpoints/endpoint-1") {
      endpoints = [];
      return route.fulfill({ status: 204, body: "" });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Add endpoint" }).click();
  await page.getByLabel("Display name").fill("Public status API");
  await page.getByLabel("Endpoint URL").fill("https://example.com/health");
  await page.getByRole("button", { name: "Register endpoint" }).click();

  await expect(page.getByRole("button", { name: "Public status API" })).toBeVisible();
  await expect(page.getByText("Not checked")).toBeVisible();

  await page.getByTitle("Pause scheduled checks").click();
  await expect(page.getByText("Paused", { exact: true })).toBeVisible();
  await expect(page.getByTitle("Enable scheduled checks")).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByTitle("Delete endpoint").click();
  await expect(page.getByText("No endpoints registered")).toBeVisible();
});
