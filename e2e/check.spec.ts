import { test, expect, type Page } from "@playwright/test";

// Build step 5 screens: Snap my bill, then "Check what we read" (frame 3). /api/read is
// replaced with fixed answers, so these tests need no vision key and no network.

// A 1 x 1 PNG stands in for the camera photo.
const PHOTO = {
  name: "bill.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
};

// Like a real IESCO bill (2026-12-19): the history lists the 12 months BEFORE the bill and no
// previous reading date. Units match the Figma close-to-the-line household.
const HISTORY = [
  ["OCT 26", 171], ["SEP 26", 188], ["AUG 26", 193], ["JUL 26", 197], ["JUN 26", 199],
  ["MAY 26", 175], ["APR 26", 135], ["MAR 26", 118], ["FEB 26", 128], ["JAN 26", 142],
  ["DEC 25", 157], ["NOV 25", 150],
] as const;

function extraction(change: { bill?: object; unclearMonths?: string[]; problems?: string[] } = {}) {
  return {
    bill: {
      disco: "IESCO",
      tariff_code: "A-1A(01)",
      reading_date: "2026-11-12",
      present_reading: 18452,
      previous_reading: 18271,
      units_this_bill: 181,
      history: HISTORY.map(([month, units]) => ({ month, units })),
      sanctioned_load_kw: 2,
      confidence: 0.9,
      ...change.bill,
    },
    unclearMonths: change.unclearMonths ?? [],
    problems: change.problems ?? [],
    complete: (change.problems ?? []).length === 0,
  };
}

async function snap(page: Page, status: number, body: object) {
  const posted: string[] = [];
  await page.route("**/api/read", async (route) => {
    posted.push(route.request().postDataBuffer()?.toString("latin1") ?? "");
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.goto("/check");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Snap your bill");
  await page.getByLabel("Photo of your bill").setInputFiles(PHOTO);
  return posted;
}

async function fill(page: Page, row: RegExp, value: string) {
  await page.getByRole("button", { name: row }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("textbox").fill(value);
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toHaveCount(0);
}

test("a bill photo becomes the frame 3 values and then the frame 2 result", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  const posted = await snap(page, 200, extraction());
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check what we read");
  expect(posted[0]).toContain('name="photo"');
  expect(posted[0]).toContain("Content-Type: image/jpeg");

  await expect(page.getByRole("button", { name: "Company: IESCO" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tariff: A-1A(01)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sanctioned load: 2 kW" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Present reading: 18,452" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reading date: 12 Nov 2026" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Units this bill: 181" })).toBeVisible();
  await expect(page.getByText("12 of 12 found")).toBeVisible();

  // Today's reading is not on the bill, so the result needs it first.
  await page.getByRole("button", { name: "Looks right, show my units" }).click();
  await expect(page.getByText("Enter the number on your meter today.")).toBeVisible();
  await fill(page, /^Today's meter reading/, "18,646");
  await page.getByRole("button", { name: "Looks right, show my units" }).click();

  await expect(page).toHaveURL(/\/result\?.*tariff=A-1A%2801%29/);
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
  await expect(page.getByText("Rs 24,100", { exact: true })).toBeVisible();
  // The bill's own month (November, 181) is added back, giving the frame 2 bars D to N.
  await expect(page.getByRole("heading", { name: "Your last 12 bills" })).toBeVisible();
  await expect(page.getByText("Under 200 every month. Closest call was June at 199.")).toBeVisible();
  await expect(page.getByRole("listitem", { name: "November: 181 units" })).toBeVisible();
  // Real bills have no previous reading date, so there is no late-reading block.
  await expect(page.getByText("Your last bill covered")).toHaveCount(0);
});

test("an unclear month must be added before the result", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await snap(
    page,
    200,
    extraction({
      bill: { history: HISTORY.filter(([m]) => m !== "SEP 26").map(([month, units]) => ({ month, units })) },
      unclearMonths: ["SEP 26"],
      problems: ["SEP 26 is unclear on the photo. Add the units so the forecast uses a full year."],
    }),
  );
  await expect(page.getByText("11 of 12 found")).toBeVisible();
  await expect(page.getByText("SEP 26 is unclear on the photo.", { exact: false })).toBeVisible();
  await fill(page, /^Today's meter reading/, "18646");
  await page.getByRole("button", { name: "Looks right, show my units" }).click();
  await expect(
    page.getByText("Add the units for September 2026 so we can check your last 6 bills."),
  ).toBeVisible();
  await fill(page, /^September 2026 units/, "188");
  await page.getByRole("button", { name: "Looks right, show my units" }).click();
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
});

test("a Time of Use bill stops at the frame 4 screen", async ({ page }) => {
  await snap(page, 200, extraction({ bill: { tariff_code: "A-1(b)", sanctioned_load_kw: 6 } }));
  await page.getByRole("button", { name: "Looks right, show my units" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The 200-unit rule does not apply to this connection.",
  );
  await expect(
    page.getByText("Your bill shows a sanctioned load of 6 kW on tariff A-1(b).", { exact: false }),
  ).toBeVisible();
});

test("a lifeline bill photo reaches the lifeline note and the manual flow (TESTS.md E)", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await snap(page, 200, extraction({ bill: { tariff_code: "A-1(a) Lifeline" } }));
  await page.getByRole("button", { name: "Looks right, show my units" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "This app does not cover lifeline connections yet.",
  );
  await page.getByRole("link", { name: "Type my numbers in" }).click();
  await expect(page).toHaveURL(/\/manual\?/);
  expect(page.url()).not.toContain("tariff=");
  await expect(page.getByLabel("Reading on your last bill")).toHaveValue("18452");
});

test("a fixed value shows on its row, and Cancel or Escape keep the old one", async ({ page }) => {
  await snap(page, 200, extraction());
  await fill(page, /^Sanctioned load/, "1.95");
  await expect(page.getByRole("button", { name: "Sanctioned load: 1.95 kW" })).toBeVisible();

  await page.getByRole("button", { name: /^Company/ }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("LESCO");
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Company: IESCO" })).toBeFocused();

  await page.getByRole("button", { name: /^Company/ }).click();
  await expect(page.getByRole("dialog").getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Company: IESCO" })).toBeVisible();
});

test("no key yet: the plain message and a way to type it in", async ({ page }) => {
  await snap(page, 503, {
    error: "Photo reading is not set up yet. Please type your bill in instead.",
  });
  await expect(
    page.getByText("Photo reading is not set up yet. Please type your bill in instead."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Type it in instead" }).click();
  await expect(page).toHaveURL(/\/manual$/);
});

test("a busy reader asks to try again, with Retake photo", async ({ page }) => {
  await snap(page, 502, {
    error: "Photo reading is busy right now. Please try again in a minute, or type your bill in.",
  });
  await expect(page.getByText("Photo reading is busy right now.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retake photo" })).toBeVisible();
});

test("the firewall's rate limit (429, not our JSON) gets its own plain message", async ({
  page,
}) => {
  await page.route("**/api/read", (route) =>
    route.fulfill({ status: 429, contentType: "text/html", body: "<h1>Too Many Requests</h1>" }),
  );
  await page.goto("/check");
  await page.getByLabel("Photo of your bill").setInputFiles(PHOTO);
  await expect(
    page.getByText(
      "Too many photo reads from this connection. Please wait a few minutes, or type your bill in.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Type it in instead" })).toBeVisible();
});

test("the Check screen fits without sideways scrolling", async ({ page }) => {
  await snap(page, 200, extraction());
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check what we read");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

// TESTS.md G and SPEC.md 2b: a previous reading date, read from the bill or typed on the
// Check screen, reaches the late-reading flag on the result.
test("a previous reading date read from the bill reaches the late-reading flag", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await snap(page, 200, extraction({ bill: { previous_reading_date: "2026-10-09" } }));
  await expect(page.getByRole("button", { name: "Previous reading date: 9 Oct 2026" })).toBeVisible();
  await fill(page, /^Today's meter reading/, "18,646");
  await page.getByRole("button", { name: "Looks right, show my units" }).click();

  await expect(page).toHaveURL(/\/result\?.*prev=2026-10-09/);
  await expect(page.getByText("Your last bill covered 34 days")).toBeVisible();
});

test("a previous reading date typed on the Check screen reaches the flag", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T12:00:00+05:00"));
  await snap(page, 200, extraction());
  // Real IESCO bills do not print it, so the row is optional and starts empty.
  await page.getByRole("button", { name: "Previous reading date: Optional" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.locator("input").fill("2026-10-09");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Previous reading date: 9 Oct 2026" })).toBeVisible();
  await fill(page, /^Today's meter reading/, "18,646");
  await page.getByRole("button", { name: "Looks right, show my units" }).click();

  await expect(page.getByText("Your last bill covered 34 days")).toBeVisible();
});

// A phone opens the camera straight away when an input has capture, with no way to pick a
// saved photo, such as a bill screenshot or a redacted copy.
test("the bill and meter photo pickers let a phone choose a saved photo", async ({ page }) => {
  await page.goto("/check");
  expect(await page.getByLabel("Photo of your bill").evaluate((el) => el.hasAttribute("capture"))).toBe(false);
  await page.goto(
    "/meter?disco=IESCO&load=2&last=18452&lastDate=2026-11-12&now=18646&today=2026-12-07&bills=199,197,193,188,171,181",
  );
  expect(await page.getByLabel("Photo of your meter").evaluate((el) => el.hasAttribute("capture"))).toBe(false);
});

// Judges do not have a bill to photograph, so Snap my bill offers two sample photos: real
// IESCO bills with personal details removed and a SAMPLE watermark (CLAUDE.md). A sample goes
// through the same photo reader as a camera photo.
async function trySample(page: Page, n: 1 | 2, status: number, body: object) {
  const posted: string[] = [];
  await page.route("**/api/read", async (route) => {
    posted.push(route.request().postDataBuffer()?.toString("latin1") ?? "");
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.goto("/check");
  await page.getByRole("button", { name: new RegExp(`^Try sample bill ${n}`) }).click();
  return posted;
}

test("a sample bill photo is read like a camera photo, with nothing to upload", async ({ page }) => {
  const posted = await trySample(page, 1, 200, extraction());
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check what we read");
  expect(posted).toHaveLength(1);
  expect(posted[0]).toContain('name="photo"');
  expect(posted[0]).toContain("Content-Type: image/jpeg");
  await expect(page.getByRole("button", { name: "Company: IESCO" })).toBeVisible();
});

// SPEC.md 10: if photo reading is busy or out of quota during judging, a sample still opens,
// with the reading the photo reader gave for it on 2026-12-19.
for (const status of [502, 429, 503]) {
  test(`a sample bill photo shows its saved reading when the reader answers ${status}`, async ({
    page,
  }) => {
    await trySample(page, 2, status, { error: "Photo reading is busy right now." });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check what we read");
    await expect(
      page.getByText("Photo reading is busy, so this shows the saved reading of this sample."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Present reading: 3133.99" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Units this bill: 102" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sanctioned load: 1.95 kW" })).toBeVisible();
  });
}

test("both sample bill photos load and are marked as samples", async ({ page }) => {
  await page.goto("/check");
  for (const n of [1, 2]) {
    const image = page.getByAltText(new RegExp(`^SAMPLE: redacted IESCO bill ${n}`));
    await expect(image).toBeVisible();
    expect(await image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  }
});
