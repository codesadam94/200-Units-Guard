import { test, expect, type Page } from "@playwright/test";

// Two helps for today's meter reading:
// 1. A "Higher than" hint that shows the last bill's reading on every today's-reading field.
// 2. The bill is remembered on this phone, so next time only today's reading is needed, and
//    it can be deleted from Home or from the result.

const CLOSE_URL =
  "/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-12&now=18646&today=2026-12-07&bills=199,197,193,188,171,181";
const PHOTO = {
  name: "bill.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
};
const SAVED_LINE = "Your IESCO bill from 12 Nov is saved on this phone.";

async function atDay(page: Page, iso: string) {
  await page.clock.setFixedTime(new Date(`${iso}T12:00:00+05:00`));
}

// Opens a typed result and waits until the page has saved its bill, which happens once the
// page runs in the browser, before going anywhere else.
async function saveTyped(page: Page) {
  await page.goto(CLOSE_URL);
  await expect(page.getByText("This bill is saved on this phone for next time.")).toBeVisible();
}

// A page saves its bill only once it runs in the browser, so absence is checked after the
// page has settled, and then on a settled Home.
async function expectNothingSaved(page: Page) {
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("This bill is saved on this phone for next time.")).toHaveCount(0);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("is saved on this phone")).toHaveCount(0);
}

// Fixes one row on the Check screen through its sheet.
async function fillRow(page: Page, row: RegExp, value: string) {
  await page.getByRole("button", { name: row }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("textbox").fill(value);
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toHaveCount(0);
}

// A meter link without the two values that change every time: today's reading and date.
function withoutToday(href: string | null) {
  const url = new URL(href ?? "", "http://localhost");
  url.searchParams.delete("now");
  url.searchParams.delete("today");
  return { path: url.pathname, params: [...url.searchParams.entries()].sort() };
}

// Part 1: the hint.

test("Type it in hints that today's reading is higher than the last bill's", async ({ page }) => {
  await page.goto("/manual");
  await page.getByLabel("Reading on your last bill").fill("18,452");
  await expect(page.getByText("Higher than 18,452, your last bill's reading.")).toBeVisible();
});

test("the Check screen's today sheet hints the bill's present reading", async ({ page }) => {
  await page.route("**/api/read", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        bill: {
          disco: "IESCO",
          tariff_code: "A-1A(01)",
          reading_date: "2026-11-19",
          present_reading: 3133.99,
          previous_reading: 3032.41,
          units_this_bill: 102,
          history: [["OCT 26", 62], ["SEP 26", 190], ["AUG 26", 173], ["JUL 26", 198], ["JUN 26", 186], ["MAY 26", 138]].map(
            ([month, units]) => ({ month, units }),
          ),
          sanctioned_load_kw: 1.95,
          confidence: 0.95,
        },
        unclearMonths: [],
        problems: [],
        complete: true,
      }),
    }),
  );
  await page.goto("/check");
  await page.getByLabel("Photo of your bill").setInputFiles(PHOTO);
  await page.getByRole("button", { name: /^Today's meter reading/ }).click();
  await expect(
    page.getByRole("dialog").getByText("Higher than 3,133.99, the present reading on this bill.", { exact: false }),
  ).toBeVisible();
});

test("the meter screen hints the last bill's reading before anything is typed", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await page.goto(CLOSE_URL);
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await page.getByRole("button", { name: "Type it instead" }).click();
  await expect(page.getByText("Higher than 18,452, your last bill's reading.")).toBeVisible();
});

// Part 2: the saved bill.

test("a typed result is remembered, and Home offers today's meter for it", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await page.goto(CLOSE_URL);
  await expect(page.getByText("This bill is saved on this phone for next time.")).toBeVisible();

  await page.goto("/");
  await expect(page.getByText(SAVED_LINE)).toBeVisible();
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Today's meter reading");
  await expect(page).toHaveURL(/last=18452/);
  await expect(page).toHaveURL(/lastDate=2026-11-12/);
});

test("Delete saved bill on Home removes it, also after a reload", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await saveTyped(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Delete saved bill" }).click();
  await expect(page.getByText("Saved bill deleted.")).toBeVisible();
  await expect(page.getByText(SAVED_LINE)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(SAVED_LINE)).toHaveCount(0);
});

test("Delete saved bill on the result removes it", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await page.goto(CLOSE_URL);
  await page.getByRole("button", { name: "Delete saved bill" }).click();
  await expect(page.getByText("Saved bill deleted.")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText(SAVED_LINE)).toHaveCount(0);
});

test("a sample is never saved, and a fresh phone shows no saved bill", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("is saved on this phone")).toHaveCount(0);
  await page.goto("/result?sample=close");
  await expect(page.getByText("This bill is saved on this phone for next time.")).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByText("is saved on this phone")).toHaveCount(0);
});

test("a sample's meter update, and the Back link on its meter screen, are never saved", async ({
  page,
}) => {
  await page.goto("/result?sample=close");
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Today's meter reading");
  await page.getByRole("button", { name: "Type it instead" }).click();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("link", { name: "Update with today's meter" })).toBeVisible();
  await expectNothingSaved(page);

  await page.goto("/result?sample=close");
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await page.getByRole("button", { name: "Type it instead" }).click();
  await page.getByLabel("Today's meter reading").fill("18,650");
  await page.getByRole("button", { name: "Use this reading" }).click();
  await expect(page.getByRole("link", { name: "Change my numbers" })).toBeVisible();
  await expectNothingSaved(page);
});

test("a sample bill photo's result is never saved", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await page.route("**/api/read", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "busy" }) }),
  );
  await page.goto("/check");
  await page.getByRole("button", { name: /^Try sample bill 2/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check what we read");
  await fillRow(page, /^Today's meter reading/, "3,140");
  await page.getByRole("button", { name: "Looks right, show my units" }).click();
  await expect(page.getByRole("link", { name: "Change my numbers" })).toBeVisible();
  await expectNothingSaved(page);
});

test("Home's saved bill opens the same meter screen as the result's own link", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await page.goto(
    "/result?disco=IESCO&tariff=A-1A(01)&load=1.95&last=3133.99&lastDate=2026-11-19&prev=2026-10-20&now=3140&today=2026-12-07&bills=120,130,140,150,160,170,180,190,185,175,165,102",
  );
  await expect(page.getByText("This bill is saved on this phone for next time.")).toBeVisible();
  const fromResult = await page.getByRole("link", { name: "Update with today's meter" }).getAttribute("href");
  await page.goto("/");
  await expect(page.getByText("Your IESCO bill from 19 Nov is saved on this phone.")).toBeVisible();
  const fromHome = await page.getByRole("link", { name: "Update with today's meter" }).getAttribute("href");
  expect(withoutToday(fromHome)).toEqual(withoutToday(fromResult));
});

test("next time, Home's saved bill needs only today's meter reading", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await saveTyped(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Update with today's meter" }).click();
  await page.getByRole("button", { name: "Type it instead" }).click();
  await page.getByLabel("Today's meter reading").fill("18,646");
  await page.getByRole("button", { name: "Use this reading" }).click();
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
  await expect(page).toHaveURL(/now=18646/);
  await expect(page).toHaveURL(/today=2026-12-07/);
});

test("a saved bill over 60 days old offers only delete", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await saveTyped(page);
  await atDay(page, "2027-02-20");
  await page.goto("/");
  await expect(
    page.getByText("Your saved IESCO bill from 12 Nov is too old to use. Use your latest bill."),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Update with today's meter" })).toHaveCount(0);
  await page.getByRole("button", { name: "Delete saved bill" }).click();
  await expect(page.getByText("Saved bill deleted.")).toBeVisible();
});

test("the Urdu Home shows the saved bill in Urdu", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await saveTyped(page);
  await page.goto("/ur");
  await expect(page.getByText("اس فون پر محفوظ ہے", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "محفوظ بل مٹائیں" })).toBeVisible();
});

test("the Urdu result says the bill is saved, in Urdu", async ({ page }) => {
  await atDay(page, "2026-12-07");
  await page.goto(`${CLOSE_URL}&lang=ur`);
  await expect(page.getByText("یہ بل اگلی بار کے لیے اس فون پر محفوظ ہے۔")).toBeVisible();
  await page.getByRole("button", { name: "محفوظ بل مٹائیں" }).click();
  await expect(page.getByText("محفوظ بل مٹا دیا گیا۔")).toBeVisible();
});

test("blocked storage changes nothing: the result and Home still work", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("storage blocked");
      },
    });
  });
  await atDay(page, "2026-12-07");
  await page.goto(CLOSE_URL);
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Try a sample bill" })).toBeVisible();
  expect(errors).toEqual([]);
});
