import { test, expect } from "@playwright/test";

// Build steps 6 and 9: the lifeline note with the manual flow (TESTS.md E), the 404 page,
// and a result whose next reading is already due.

const BILLS = "157,142,128,118,135,175,199,197,193,188,171,181";

test("a lifeline bill gets a note and the manual flow, without the lifeline code", async ({
  page,
}) => {
  const tariff = encodeURIComponent("A-1(a) Lifeline");
  await page.goto(
    `/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-12&now=18600&today=2026-12-07&bills=${BILLS}&tariff=${tariff}`,
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "This app does not cover lifeline connections yet.",
  );
  await expect(page.getByText("Your bill shows tariff A-1(a) Lifeline.", { exact: false })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("Not affiliated with NEPRA");

  await page.getByRole("link", { name: "Type my numbers in" }).click();
  await expect(page).toHaveURL(/\/manual\?/);
  expect(page.url()).not.toContain("tariff=");
  await expect(page.getByLabel("Reading on your last bill")).toHaveValue("18452");
  await expect(page.getByLabel("Date of that reading")).toHaveValue("2026-11-12");
});

test("an address the app does not know gets a plain 404 page", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We could not find that page");
  await expect(page.getByRole("img", { name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Back to start" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("once the next reading is due, the screen says so instead of a past safe-pace date", async ({
  page,
}) => {
  // Read 1 Nov, today 7 Dec: the 30-day cycle ended on 1 Dec.
  await page.goto(
    `/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-01&now=18560&today=2026-12-07&bills=${BILLS}`,
  );
  await expect(page.getByText("The next reading is due now.", { exact: false })).toBeVisible();
  // 108 used in 36 days is 3 a day, so the 92 units left last about 31 more days.
  await expect(
    page.getByText("Your reading is 6 days late. At your pace you will cross 200 in 31 days.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText("At your pace you will finish near", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Due now", { exact: true })).toBeVisible();
  await expect(page.getByText("units count until it is read")).toBeVisible();
  await expect(page.getByText("Safe pace until", { exact: false })).toHaveCount(0);
});

test("a late reading close to 200 warns that this pace crosses tomorrow", async ({ page }) => {
  // 195 used in 36 days (about 5.4 a day), 6 days past the 30-day cycle: the forecast alone
  // would say "finish near 195", but 5 units is less than a day at this pace.
  await page.goto(
    `/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-01&now=18647&today=2026-12-07&bills=${BILLS}`,
  );
  await expect(
    page.getByText("Your reading is 6 days late. At your pace you will cross 200 tomorrow.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: "5 units left" })).toBeVisible();
  // Overdue, the forecast equals the units used, so the bar shows only the used label.
  await expect(page.getByRole("img", { name: "195 units used, limit 200" })).toBeVisible();
  await expect(page.getByText("195 forecast")).toHaveCount(0);
  await expect(page.getByText("195 used", { exact: true })).toBeVisible();
});

test("an on-time result keeps the forecast on the bar", async ({ page }) => {
  await page.goto("/result?sample=close");
  await expect(page.getByRole("img", { name: "194 units used, forecast 233, limit 200" })).toBeVisible();
  await expect(page.getByText("233 forecast", { exact: true })).toBeVisible();
});

test("on the 30th day the reading is due today", async ({ page }) => {
  await page.goto(
    `/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-07&now=18542&today=2026-12-07&bills=${BILLS}`,
  );
  await expect(
    page.getByText("Your reading is due today. At your pace you will cross 200 in 37 days.", {
      exact: true,
    }),
  ).toBeVisible();
});

test("the 404 and lifeline pages fit without sideways scrolling", async ({ page }) => {
  for (const url of [
    "/no-such-page",
    `/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-12&now=18600&today=2026-12-07&bills=${BILLS}&tariff=Lifeline`,
  ]) {
    await page.goto(url);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, url).toBeLessThanOrEqual(0);
  }
});
