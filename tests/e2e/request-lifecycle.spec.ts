import { expect, test } from "@playwright/test";

test("request lifecycle: post, view status, submit a donor offer", async ({ page }) => {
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

  // Status page renders the request as active.
  const donateButton = page.getByRole("button", { name: /I can donate/i });
  await expect(donateButton).toBeVisible();

  // Submit a donor offer.
  await donateButton.click();
  await page.getByPlaceholder(/Your name/i).fill("Playwright Donor");
  await page.getByRole("button", { name: /Send offer/i }).click();

  await expect(page.getByText(/Thank you\. The family has been notified\./i)).toBeVisible();

  expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
  expect(failedRequests, failedRequests.join("\n")).toEqual([]);
});