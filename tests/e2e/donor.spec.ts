import { expect, test } from "@playwright/test";

test("registers a donor without console or request errors", async ({ page }) => {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      !message.text().includes("401 (Unauthorized)")
    ) {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  page.on("requestfailed", (request) => {
    failedRequests.push(request.url());
  });

  await page.goto("/donor");

  await page.locator("#donor-name").fill("Playwright Donor");
  const phone = `98${Math.floor(Math.random() * 100000000)
    .toString()
    .padStart(8, "0")}`;
  await page.locator("#donor-phone").fill(phone);
  await page.getByRole("button", { name: "A+", exact: true }).click();

  const districtInput = page.getByPlaceholder(/select district/i);
  await districtInput.click();
  await districtInput.fill("Kathmandu");
  await page.getByRole("button", { name: "Kathmandu", exact: true }).click();

  await page.getByLabel(/confirm i am eligible/i).check();

  await page.getByRole("button", { name: /register as donor/i }).click();

  await expect(page.getByText(/on the donor list/i)).toBeVisible();

  expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
  expect(failedRequests, failedRequests.join("\n")).toEqual([]);
});