import { test, expect } from "@playwright/test";

// The result screen in Urdu (decided 20 Dec): the اردو toggle switches the same result to
// Urdu with lang=ur, right to left, using the reviewed sheet's wording. The numbers, the
// register, the bar and the history charts are the same as in English.

const BILLS = "157,142,128,118,135,175,199,197,193,188,171,181";

test("the toggle shows the close sample in Urdu and English brings it back", async ({ page }) => {
  await page.goto("/result?sample=close");
  await page.getByRole("link", { name: "اردو" }).click();
  await expect(page).toHaveURL(/\/result\?sample=close&lang=ur$/);

  const main = page.getByRole("main");
  await expect(main).toHaveAttribute("lang", "ur");
  await expect(main).toHaveAttribute("dir", "rtl");
  await expect(page.getByText("IESCO بل، آخری ریڈنگ 12 نومبر۔ آج 7 دسمبر ہے۔")).toBeVisible();
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
  await expect(page.getByText("یونٹ باقی ہیں، اس کے بعد پروٹیکٹڈ ریٹ ختم")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "اسی رفتار سے آپ کل 200 یونٹ سے آگے نکل جائیں گے۔" }),
  ).toBeVisible();
  await expect(
    page.getByText("آپ 25 دن میں 194 یونٹ استعمال کر چکے ہیں، یعنی روزانہ تقریباً 7.8۔", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByText("194 استعمال", { exact: true })).toBeVisible();
  await expect(page.getByText("233 اندازہ", { exact: true })).toBeVisible();
  await expect(page.getByText("12 دسمبر تک محفوظ رفتار")).toBeVisible();
  await expect(page.getByText("Rs 24,100", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "آپ کے پچھلے 12 بل" })).toBeVisible();
  await expect(page.getByText("ہر مہینے 200 سے کم۔ سب سے قریب جون تھا، 199 یونٹ۔")).toBeVisible();
  await expect(page.getByRole("heading", { name: "آپ کا پچھلا بل 34 دن کا تھا" })).toBeVisible();
  await expect(page.getByRole("link", { name: "آج کی میٹر ریڈنگ ڈالیں" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText(
    "NEPRA، PITC یا کسی بھی DISCO سے کوئی تعلق نہیں۔",
  );

  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/result\?sample=close$/);
  await expect(page.getByRole("heading", { name: "At your pace you will cross 200 tomorrow." })).toBeVisible();
});

test("the share dialog speaks Urdu on the Urdu result", async ({ page }) => {
  await page.goto("/result?sample=close&lang=ur");
  await page.getByRole("button", { name: "واٹس ایپ پر شیئر کریں" }).click();
  const dialog = page.getByRole("dialog", { name: "Share card" });
  await expect(dialog.getByRole("link", { name: "واٹس ایپ پر بھیجیں" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "بند کریں" })).toBeVisible();
  await dialog.getByRole("button", { name: "بند کریں" }).click();
  await expect(dialog).toHaveCount(0);
});

test("an overdue reading reads in Urdu, with the bar's forecast hidden", async ({ page }) => {
  await page.goto(
    `/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-01&now=18647&today=2026-12-07&bills=${BILLS}&lang=ur`,
  );
  await expect(
    page.getByRole("heading", {
      name: "آپ کی میٹر ریڈنگ 6 دن لیٹ ہے۔ اسی رفتار سے آپ کل 200 یونٹ سے آگے نکل جائیں گے۔",
    }),
  ).toBeVisible();
  await expect(page.getByText("ابھی", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "195 units used, limit 200" })).toBeVisible();
  await expect(page.getByText("195 اندازہ", { exact: true })).toHaveCount(0);
  await expect(page.getByText("195 استعمال", { exact: true })).toBeVisible();
});

test("a household already over 200 reads in Urdu", async ({ page }) => {
  await page.goto(
    "/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-12&now=18500&today=2026-12-07&bills=150,160,201,180,190,195&lang=ur",
  );
  await expect(page.getByRole("heading", { name: /نان پروٹیکٹڈ ریٹ پر ہیں۔$/ })).toBeVisible();
  await expect(page.getByText("یونٹ باقی ہیں اس مہینے 200 کی حد تک")).toBeVisible();
});

test("the Urdu result fits phone screens without sideways scrolling", async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    for (const url of [
      "/result?sample=close&lang=ur",
      "/result?sample=safe&lang=ur",
      `/result?disco=IESCO&load=2&last=18452&lastDate=2026-11-01&now=18647&today=2026-12-07&bills=${BILLS}&lang=ur`,
    ]) {
      await page.goto(url);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${url} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});
