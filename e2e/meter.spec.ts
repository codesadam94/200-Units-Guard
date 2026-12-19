import { test, expect } from "@playwright/test";

// Build step 7, typed: "Update with today's meter" on a result opens frame 9 with a typed
// reading, and the result comes back with today's reading and date.

test("a new reading for today updates the close-to-the-line result", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto("/result?sample=close");
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await expect(page).toHaveURL(/\/meter\?/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Today's meter reading");
  await expect(page.getByText("Your last bill was read at 18,452 on 12 Nov.")).toBeVisible();
  await expect(page.getByRole("img", { name: "No reading yet" })).toBeVisible();

  await page.getByLabel("Today's meter reading").fill("18,600");
  // Frame 9's line follows the typed number, and the register shows it.
  await expect(
    page.getByText("Your last bill was read at 18,452 on 12 Nov, so you have used 148 units since."),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: "Meter reading 18600" })).toBeVisible();

  await page.getByRole("button", { name: "Use this reading" }).click();
  await expect(page).toHaveURL(/\/result\?.*now=18600.*today=2026-12-07/);
  await expect(page.getByRole("img", { name: "52 units left" })).toBeVisible();
  await expect(page.getByText("IESCO bill, last read 12 Nov. Today is 7 Dec.")).toBeVisible();
  // All 12 months of the sample's history come along.
  await expect(page.getByRole("heading", { name: "Your last 12 bills" })).toBeVisible();
});

test("a reading below the bill's gets a plain message and no result", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto("/result?sample=safe");
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await page.getByLabel("Today's meter reading").fill("18,000");
  await page.getByRole("button", { name: "Use this reading" }).click();
  await expect(
    page.getByText("Today's reading cannot be lower than the reading on your last bill."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/meter\?/);
  await expect(page.getByLabel("Today's meter reading")).toBeFocused();
});

test("Back returns to the same result", async ({ page }) => {
  await page.goto(
    "/result?disco=IESCO&load=1.95&last=2744&lastDate=2026-11-19&now=2818.95&today=2026-12-07&bills=140,152,160,149,131,102",
  );
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/result\?.*now=2818\.95/);
  await expect(page.getByRole("img", { name: /units left/ })).toBeVisible();
});

test("the meter screen without a bill explains itself", async ({ page }) => {
  await page.goto("/meter");
  await expect(page.getByRole("heading", { name: "Start from your bill" })).toBeVisible();
});
