import { test, expect, type Page } from "@playwright/test";

// Build step 7: "Update with today's meter" on a result opens frame 9. A meter photo is read
// by /api/read-meter, replaced here with fixed answers so no vision key or network is needed.
// Typing the reading is the fallback. The result comes back with today's reading and date.

// A 1 x 1 PNG stands in for the camera photo.
const PHOTO = {
  name: "meter.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
};
const PRIVACY =
  "Your photo is sent once to Google Gemini to read the values. This app does not store it.";

async function openMeter(page: Page, sample = "close") {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto(`/result?sample=${sample}`);
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await expect(page).toHaveURL(/\/meter\?/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Today's meter reading");
}

async function snap(page: Page, status: number, body: string, contentType = "application/json") {
  let posts = 0;
  await page.route("**/api/read-meter", async (route) => {
    posts += 1;
    await route.fulfill({ status, contentType, body });
  });
  await page.getByLabel("Photo of your meter").setInputFiles(PHOTO);
  return () => posts;
}

test("a meter photo gives frame 9's numbers, and Use this reading updates the result", async ({
  page,
}) => {
  await openMeter(page);
  await expect(page.getByText(PRIVACY, { exact: false })).toBeVisible();
  await expect(page.getByText("Your last bill was read at 18,452 on 12 Nov.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Snap my meter" })).toBeVisible();

  const posts = await snap(
    page,
    200,
    JSON.stringify({ reading: 18646, confidence: 0.99, problems: [], complete: true }),
  );
  await expect(page.getByText("We read 18,646")).toBeVisible();
  await expect(page.getByText("Numbers found")).toBeVisible();
  await expect(page.getByRole("img", { name: "Meter reading 18646" })).toBeVisible();
  await expect(
    page.getByText("Your last bill was read at 18,452 on 12 Nov, so you have used 194 units since."),
  ).toBeVisible();
  // Frame 9 shows two buttons once the numbers are found.
  await expect(page.getByRole("button", { name: "Type it instead" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back" })).toHaveCount(0);
  expect(posts()).toBe(1);

  await page.getByRole("button", { name: "Use this reading" }).click();
  await expect(page).toHaveURL(/\/result\?.*now=18646.*today=2026-12-07/);
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your last 12 bills" })).toBeVisible();
});

test("Fix changes the number read from the photo, and Cancel keeps it", async ({ page }) => {
  await openMeter(page);
  await snap(
    page,
    200,
    JSON.stringify({ reading: 18646, confidence: 0.99, problems: [], complete: true }),
  );
  await page.getByRole("button", { name: "Fix" }).click();
  let sheet = page.getByRole("dialog");
  await sheet.getByRole("textbox").fill("18,600");
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("We read 18,646")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fix" })).toBeFocused();

  await page.getByRole("button", { name: "Fix" }).click();
  sheet = page.getByRole("dialog");
  await sheet.getByRole("textbox").fill("18,600");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("We read 18,600")).toBeVisible();
  await expect(page.getByText("so you have used 148 units since.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Use this reading" }).click();
  await expect(page.getByRole("img", { name: "52 units left" })).toBeVisible();
});

test("a low confidence keeps the number and asks for a check", async ({ page }) => {
  await openMeter(page);
  await snap(
    page,
    200,
    JSON.stringify({
      reading: 2818.953,
      confidence: 0.4,
      problems: ["The number may be misread. Please check it against your meter."],
      complete: true,
    }),
  );
  // Readings keep at most 2 decimals.
  await expect(page.getByText("We read 2,818.95")).toBeVisible();
  await expect(
    page.getByText("The number may be misread. Please check it against your meter."),
  ).toBeVisible();
});

test("a photo that is not a meter says so and offers a retake", async ({ page }) => {
  await openMeter(page);
  await snap(
    page,
    200,
    JSON.stringify({
      confidence: 0,
      problems: ["This photo does not show an electricity meter."],
      complete: false,
    }),
  );
  await expect(page.getByText("This photo does not show an electricity meter.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retake photo" })).toBeVisible();
  await expect(page.getByText("We read", { exact: false })).toHaveCount(0);
});

test("no key yet: the route's plain message, and typing still works", async ({ page }) => {
  await openMeter(page);
  await snap(
    page,
    503,
    JSON.stringify({
      error: "Meter photo reading is not set up yet. Please type today's reading instead.",
    }),
  );
  await expect(
    page.getByText("Meter photo reading is not set up yet. Please type today's reading instead."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Type it instead" }).click();
  await expect(page.getByLabel("Today's meter reading")).toBeFocused();
});

test("the firewall's rate limit (429, not our JSON) gets its own message", async ({ page }) => {
  await openMeter(page);
  await snap(page, 429, "<h1>Too Many Requests</h1>", "text/html");
  await expect(
    page.getByText(
      "Too many photo reads from this connection. Please wait a few minutes, or type the reading.",
    ),
  ).toBeVisible();
});

test("a typed reading for today updates the close-to-the-line result", async ({ page }) => {
  await openMeter(page);
  await expect(page.getByRole("img", { name: "No reading yet" })).toBeVisible();
  await page.getByRole("button", { name: "Type it instead" }).click();
  await expect(page.getByLabel("Today's meter reading")).toBeFocused();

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

test("a typed reading below the bill's gets a plain message and no result", async ({ page }) => {
  await openMeter(page, "safe");
  await page.getByRole("button", { name: "Type it instead" }).click();
  await page.getByLabel("Today's meter reading").fill("18,000");
  await page.getByRole("button", { name: "Use this reading" }).click();
  await expect(
    page.getByText("Today's reading cannot be lower than the reading on your last bill."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/meter\?/);
  await expect(page.getByLabel("Today's meter reading")).toBeFocused();
});

test("a sample keeps its own date on any real day, so frame 9 still gives 6 units left", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00+05:00"));
  await page.goto("/result?sample=close");
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await expect(page).toHaveURL(/\/meter\?.*keepDate=1/);
  await expect(page.getByText("Sample household: today is taken as 7 Dec.")).toBeVisible();
  await page.getByRole("button", { name: "Type it instead" }).click();
  await page.getByLabel("Today's meter reading").fill("18,646");
  await page.getByRole("button", { name: "Use this reading" }).click();
  await expect(page).toHaveURL(/\/result\?.*today=2026-12-07/);
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
});

test("a household's own numbers use the real date", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00+05:00"));
  await page.goto(
    "/result?disco=IESCO&load=2&last=18452&lastDate=2026-12-01&now=18500&today=2026-12-10&bills=150,160,170,180,190,195",
  );
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  expect(page.url()).not.toContain("keepDate");
  await expect(page.getByText("Sample household", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Type it instead" }).click();
  await page.getByLabel("Today's meter reading").fill("18,600");
  await page.getByRole("button", { name: "Use this reading" }).click();
  await expect(page).toHaveURL(/\/result\?.*today=2026-12-28/);
});

test("Back returns to the same result", async ({ page }) => {
  await page.goto(
    "/result?disco=IESCO&load=1.95&last=2744&lastDate=2026-11-19&now=2818.95&today=2026-12-07&bills=140,152,160,149,131,102",
  );
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  // Wait for /meter first: the result page has its own "Back to start" link.
  await expect(page).toHaveURL(/\/meter\?/);
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/result\?.*now=2818\.95/);
  await expect(page.getByRole("img", { name: /units left/ })).toBeVisible();
});

test("the meter screen fits without sideways scrolling", async ({ page }) => {
  await openMeter(page);
  await snap(
    page,
    200,
    JSON.stringify({ reading: 18646, confidence: 0.99, problems: [], complete: true }),
  );
  await expect(page.getByText("We read 18,646")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the meter screen without a bill explains itself", async ({ page }) => {
  await page.goto("/meter");
  await expect(page.getByRole("heading", { name: "Start from your bill" })).toBeVisible();
});

// TESTS.md G: the date of the reading before the last one must survive a new meter reading,
// or the updated result loses the late-reading flag.
test("a typed meter update keeps the late-reading flag", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await page.goto(
    "/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-12&prev=2026-10-09&now=18600&today=2026-12-07&bills=199,197,193,188,171,181",
  );
  await expect(page.getByText("Your last bill covered 34 days")).toBeVisible();
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Today's meter reading");
  await page.getByRole("button", { name: "Type it instead" }).click();
  await page.getByLabel("Today's meter reading").fill("18,646");
  await page.getByRole("button", { name: "Use this reading" }).click();

  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
  await expect(page).toHaveURL(/prev=2026-10-09/);
  await expect(page.getByText("Your last bill covered 34 days")).toBeVisible();
});
