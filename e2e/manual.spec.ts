import { test, expect, type Page } from "@playwright/test";

// The two protected households in the Figma frames share one IESCO bill:
// 2 kW, read at 18,452 on 12 Nov, last 6 bills 199, 197, 193, 188, 171, 181 (June to November).
const BILLS = ["199", "197", "193", "188", "171", "181"];
const CLOSE_URL =
  "/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-12&now=18646&today=2026-12-07&bills=199,197,193,188,171,181";
const SAFE_URL =
  "/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-12&now=18541&today=2026-11-27&bills=199,197,193,188,171,181";

async function fillForm(
  page: Page,
  values: { load: string; now: string; lastDate?: string; last?: string },
) {
  await page.getByLabel("Electricity company").fill("IESCO");
  await page.getByLabel("Sanctioned load (kW)").fill(values.load);
  await page.getByLabel("Reading on your last bill").fill(values.last ?? "18,452");
  await page.getByLabel("Date of that reading").fill(values.lastDate ?? "2026-11-12");
  await page.getByLabel("Today's meter reading").fill(values.now);
  for (const [i, units] of BILLS.entries()) await page.locator(`#bill-${i}`).fill(units);
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test("close to the line: typed numbers give the frame 2 result", async ({ page }) => {
  const errors = collectErrors(page);
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto("/manual");
  await fillForm(page, { load: "2", now: "18,646" });
  await page.getByRole("button", { name: "Show my units" }).click();

  await expect(page).toHaveURL(/\/result\?.*today=2026-12-07/);
  await expect(page.getByText("IESCO bill, last read 12 Nov. Today is 7 Dec.")).toBeVisible();
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
  await expect(page.getByText("units left before you lose protected rates")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "At your pace you will cross 200 tomorrow." }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "You have used 194 units in 25 days, about 7.8 a day. The next reading is in 5 days.",
    ),
  ).toBeVisible();
  await expect(page.getByText("233 forecast")).toBeVisible();
  await expect(page.getByText("Safe pace until 12 Dec")).toBeVisible();
  await expect(page.getByText("1.2", { exact: true })).toBeVisible();
  await expect(page.getByText("Crossing will cost you about")).toBeVisible();
  await expect(page.getByText("Rs 24,100", { exact: true })).toBeVisible();
  await expect(
    page.getByText("How this is worked out: 5,457.30 + 6 × 3,109.00 = Rs 24,111.30."),
  ).toBeVisible();
  await expect(page.getByText("Estimate, excluding taxes and adjustments.", { exact: false })).toBeVisible();
  await expect(
    page.getByText("Under 200 every month. Closest call was June at 199."),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("smart meter decimal readings are accepted and units are rounded", async ({ page }) => {
  // Real IESCO smart meter (2026-12-19): 2744 to 2818.95 is 74.95 units.
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto("/manual");
  await fillForm(page, { load: "1.95", last: "2,744", now: "2,818.95" });
  await page.getByRole("button", { name: "Show my units" }).click();
  await expect(page).toHaveURL(/\/result\?.*now=2818\.95/);
  await expect(page.getByRole("img", { name: "125 units left" })).toBeVisible();
  await expect(
    page.getByText(
      "You have used 75 units in 25 days, about 3.0 a day. The next reading is in 5 days.",
    ),
  ).toBeVisible();
  await expect(page.getByText("75 used")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "At your pace you will finish near 90." }),
  ).toBeVisible();
});

test("a reading with more than 2 decimals gets a plain message", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto("/manual");
  await fillForm(page, { load: "2", now: "18,646.125" });
  await page.getByRole("button", { name: "Show my units" }).click();
  await expect(
    page.getByText("Enter the reading as a number, such as 18646 or 2818.95."),
  ).toBeVisible();
});

test("comfortably safe: frame 7 numbers and the SPEC 4.5 worked check", async ({ page }) => {
  await page.goto(SAFE_URL);
  await expect(page.getByRole("img", { name: "111 units left" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "At your pace you will finish near 178." }),
  ).toBeVisible();
  await expect(page.getByText("89 used")).toBeVisible();
  await expect(page.getByText("178 forecast")).toBeVisible();
  await expect(page.getByText("5.9", { exact: true })).toBeVisible();
  await expect(page.getByText("7.4", { exact: true })).toBeVisible();
  await expect(page.getByText("If you did cross 200, it would cost about")).toBeVisible();
  await expect(page.getByText("Rs 23,050", { exact: true })).toBeVisible();
  await expect(
    page.getByText("How this is worked out: 4,398.10 + 6 × 3,109.00 = Rs 23,052.10."),
  ).toBeVisible();
});

test("a bill over 200 in the last six shows the unprotected state and no crossing cost", async ({
  page,
}) => {
  await page.goto(
    "/result?disco=LESCO&load=3&last=5000&lastDate=2026-11-12&now=5090&today=2026-11-27&bills=150,160,212,170,165,140",
  );
  await expect(
    page.getByRole("heading", { name: "You are on unprotected rates until the February bill." }),
  ).toBeVisible();
  await expect(page.getByText("Your August bill was 212 units, over 200")).toBeVisible();
  await expect(page.getByText("units left under 200 this month")).toBeVisible();
  await expect(page.getByText("it would cost about")).toHaveCount(0);
  await expect(page.getByText("Crossing will cost you about")).toHaveCount(0);
  await expect(page.getByText("August was over 200, at 212 units.")).toBeVisible();
});

test("an empty form shows a message under each field and moves focus", async ({ page }) => {
  await page.goto("/manual");
  await page.getByRole("button", { name: "Show my units" }).click();
  await expect(page).toHaveURL(/\/manual$/);
  await expect(page.getByText("Enter the sanctioned load from your bill, in kW.")).toBeVisible();
  await expect(page.getByText("Enter the reading printed on your last bill.")).toBeVisible();
  await expect(page.getByText("Enter the reading date from your last bill.")).toBeVisible();
  await expect(page.getByText("Enter the number on your meter today.")).toBeVisible();
  await expect(page.getByText("Enter the units from each of your last 6 bills.")).toBeVisible();
  await expect(page.getByLabel("Sanctioned load (kW)")).toBeFocused();
});

test("bad values get plain messages and no result", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto("/manual");
  await fillForm(page, { load: "6", now: "18,000" });
  await page.getByRole("button", { name: "Show my units" }).click();
  await expect(
    page.getByText(
      "Connections of 5 kW and above are billed on Time of Use, so the 200-unit rule does not apply.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("Today's reading cannot be lower than the reading on your last bill."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/manual$/);
});

test("a bill read today is turned away with a reason", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-12T18:00:00+05:00"));
  await page.goto("/manual");
  await fillForm(page, { load: "2", now: "18,460" });
  await page.getByRole("button", { name: "Show my units" }).click();
  await expect(page.getByText("Your last bill was read today.", { exact: false })).toBeVisible();
});

test("a broken result link explains itself", async ({ page }) => {
  await page.goto("/result?load=abc");
  await expect(
    page.getByRole("heading", { name: "We could not read those numbers" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Type them in again" }).click();
  await expect(page).toHaveURL(/\/manual$/);
});

test("Change my numbers refills the form, and Back to start goes home", async ({ page }) => {
  await page.goto(CLOSE_URL);
  await page.getByRole("link", { name: "Change my numbers" }).click();
  await expect(page).toHaveURL(/\/manual\?/);
  await expect(page.getByLabel("Today's meter reading")).toHaveValue("18646");
  await expect(page.getByLabel("Date of that reading")).toHaveValue("2026-11-12");
  await expect(page.locator("#bill-5")).toHaveValue("181");
  await page.goto(CLOSE_URL);
  await page.getByRole("link", { name: "Back to start" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("result fits the screen without sideways scrolling", async ({ page }) => {
  for (const url of [CLOSE_URL, SAFE_URL]) {
    await page.goto(url);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

// TESTS.md G and SPEC.md 2b: the late-reading flag needs the date of the reading before the
// last one. Bills such as IESCO's do not print it, so the form asks for it, optionally.
const PREV_LABEL = "Date of the reading before that";

test("the reading before the last one shows the late-reading flag (TESTS.md G)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto("/manual");
  await fillForm(page, { load: "2", now: "18,646" });
  await page.getByLabel(PREV_LABEL).fill("2026-10-09");
  await page.getByRole("button", { name: "Show my units" }).click();

  await expect(page).toHaveURL(/\/result\?.*prev=2026-10-09/);
  await expect(page.getByText("Your last bill covered 34 days")).toBeVisible();
  await expect(page.getByText("Readings on 9 Oct and 12 Nov.", { exact: false })).toBeVisible();
  // The same household keeps the date when today's reading is updated or the numbers change.
  await expect(page.getByRole("link", { name: "Update with today's meter" })).toHaveAttribute(
    "href",
    /prev=2026-10-09/,
  );
  await page.getByRole("link", { name: "Change my numbers" }).click();
  await expect(page.getByLabel(PREV_LABEL)).toHaveValue("2026-10-09");
});

test("a 30-day gap between readings shows no late-reading flag", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto("/manual");
  await fillForm(page, { load: "2", now: "18,646" });
  await page.getByLabel(PREV_LABEL).fill("2026-10-13");
  await page.getByRole("button", { name: "Show my units" }).click();

  await expect(page).toHaveURL(/\/result\?.*prev=2026-10-13/);
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
  await expect(page.getByText("Your last bill covered")).toHaveCount(0);
});

test("a reading before the last one that is not earlier gets a plain message", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto("/manual");
  await fillForm(page, { load: "2", now: "18,646" });
  await page.getByLabel(PREV_LABEL).fill("2026-11-20");
  await page.getByRole("button", { name: "Show my units" }).click();

  await expect(page.getByText("This date must be before the date of your last reading.")).toBeVisible();
  await expect(page).toHaveURL(/\/manual$/);
});
