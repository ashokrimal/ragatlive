import { expect, test } from "@playwright/test";

test("registers a donor without console or request errors", async ({ page }) => {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  page.on("requestfailed", (request) => {
    failedRequests.push(request.url());
  });

  await page.goto("/donor");

  await page.locator("#donor-name").fill("Playwright Donor");
  await page.locator("#donor-phone").fill("9800000001");
  await page.getByRole("button", { name: "A+", exact: true }).click();

  const districtInput = page.getByPlaceholder(/select district/i);
  await districtInput.click();
  await districtInput.fill("Kathmandu");
  await page.getByRole("button", { name: "Kathmandu", exact: true }).click();

  await page.getByRole("button", { name: /register as donor/i }).click();

  await expect(page.getByText(/registered|donor id/i)).toBeVisible();

  expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
  expect(failedRequests, failedRequests.join("\n")).toEqual([]);
});