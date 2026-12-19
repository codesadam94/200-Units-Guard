import { test, expect } from "@playwright/test";

test("home page matches frame 1 and has the tariff footer", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);

  await expect(page).toHaveTitle("200 Units Guard");
  await expect(page.getByRole("img", { name: "A meter reading 199" })).toBeVisible();
  await expect(page.getByText("A meter at 199. One more unit changes your bill.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "How close is your home to 200 units?",
  );

  // CLAUDE.md wording rules: tariff source and date in the footer, estimates, not official.
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("Rates from S.R.O. 279(I)/2026");
  await expect(footer).toContainText("checked 16 Dec 2026");
  await expect(footer).toContainText("Estimates exclude taxes and adjustments");
  await expect(footer).toContainText("Not affiliated with NEPRA, PITC or any DISCO");
  await expect(page.locator("body")).not.toContainText(/\bofficial\b/i);

  expect(errors).toEqual([]);
});

test("Type it in opens the form, and the app name leads home", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Type it in" }).click();
  await expect(page).toHaveURL(/\/manual$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Type in your numbers");
  await page.getByRole("link", { name: "200 Units Guard" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("home page fits the screen without sideways scrolling", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
