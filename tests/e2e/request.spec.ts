import { expect, test } from "@playwright/test";

test("posts a blood request and opens its status page", async ({ page }) => {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  page.on("requestfailed", (request) => {
    failedRequests.push(request.url());
  });

  await page.goto("/request");

  await page.getByRole("button", { name: "A+" }).click();

  const districtInput = page.getByPlaceholder(/select district/i);
  await districtInput.click();
  await districtInput.fill("Kathmandu");
  await page.getByRole("button", { name: "Kathmandu", exact: true }).click();

  const phone = `98${Math.floor(Math.random() * 100000000)
    .toString()
    .padStart(8, "0")}`;
  await page.locator("#phone").fill(phone);

  await page.getByRole("button", { name: /post blood request/i }).click();

  await expect(page).toHaveURL(/\/r\/[A-Z0-9]+/);

  expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
  expect(failedRequests, failedRequests.join("\n")).toEqual([]);
});