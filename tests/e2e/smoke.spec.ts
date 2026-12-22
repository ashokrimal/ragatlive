import { expect, test } from "@playwright/test";

test("smoke: post a request, register a donor, see it on the board", async ({
  page,
}) => {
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
    // A test navigation can abort a background fetch that is still running.
    if (request.failure()?.errorText === "net::ERR_ABORTED") return;
    failedRequests.push(request.url());
  });

  const token = `smoke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // Post a request.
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
  await page.locator("#notes").fill(token);

  await page.getByRole("button", { name: /post blood request/i }).click();
  await expect(page).toHaveURL(/\/r\/[A-Z0-9]+/);

  // Register a donor.
  await page.goto("/donor");
  await page.locator("#donor-name").fill("Playwright Smoke Donor");
  const donorPhone = `98${Math.floor(Math.random() * 100000000)
    .toString()
    .padStart(8, "0")}`;
  await page.locator("#donor-phone").fill(donorPhone);
  await page.getByRole("button", { name: "A+", exact: true }).click();

  const donorDistrict = page.getByPlaceholder(/select district/i);
  await donorDistrict.click();
  await donorDistrict.fill("Kathmandu");
  await page.getByRole("button", { name: "Kathmandu", exact: true }).click();

  await page.getByLabel(/confirm i am eligible/i).check();
  await page.getByRole("button", { name: /register as donor/i }).click();
  await expect(page.getByText(/on the donor list/i)).toBeVisible();

  // The new request shows up on the live board.
  await page.goto("/");
  await expect(page.getByText(token).first()).toBeVisible();

  expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
  expect(failedRequests, failedRequests.join("\n")).toEqual([]);
});