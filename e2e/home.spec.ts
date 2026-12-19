import { test, expect } from "@playwright/test";

test("home page loads with the app name, promise and tariff footer", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);

  await expect(page).toHaveTitle("200 Units Guard");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "200 Units Guard",
  );
  await expect(page.getByText("Snap your bijli bill.")).toBeVisible();

  // CLAUDE.md wording rules: tariff source and date in the footer, not official.
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("S.R.O. 279(I)/2026");
  await expect(footer).toContainText("Checked 16 Dec 2026");
  await expect(footer).toContainText(
    "estimates, excluding taxes and adjustments",
  );
  await expect(footer).toContainText(
    "Not affiliated with NEPRA, PITC or any DISCO",
  );
  await expect(page.locator("body")).not.toContainText(/\bofficial\b/i);

  expect(errors).toEqual([]);
});

test("home page fits the screen without sideways scrolling", async ({
  page,
}) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
