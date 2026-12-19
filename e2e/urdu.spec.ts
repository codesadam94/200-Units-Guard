import { test, expect } from "@playwright/test";

// Build step 8: Home in Urdu (Figma frame 12) and the language toggle on every screen.

test("the toggle opens the Urdu Home, right to left, and English comes back", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("link", { name: "اردو" }).click();
  await expect(page).toHaveURL(/\/ur$/);

  const urdu = page.locator('[lang="ur"][dir="rtl"]').first();
  await expect(urdu).toBeVisible();
  // The app name in the top bar sits outside the page body, so it needs its own direction,
  // or "200" lands on the wrong side.
  await expect(page.getByRole("link", { name: "200 یونٹ گارڈ" })).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "آپ کا گھر 200 یونٹ سے کتنا دور ہے؟",
  );
  await expect(page.getByText("میٹر 199 پر ہے۔ ایک یونٹ اور، اور بل بدل جاتا ہے۔")).toBeVisible();
  await expect(page.getByRole("link", { name: "نمونہ بل آزمائیں" })).toHaveAttribute("href", "/sample");
  await expect(page.getByRole("link", { name: "خود لکھیں" })).toHaveAttribute("href", "/manual");

  // CLAUDE.md wording rules in Urdu: source, date, estimates, not official.
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("279(I)/2026");
  await expect(footer).toContainText("16 دسمبر 2026");
  await expect(footer).toContainText("وابستہ نہیں");

  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "How close is your home to 200 units?",
  );
  expect(errors).toEqual([]);
});

test("the meter register still reads 199 left to right on the Urdu Home", async ({ page }) => {
  await page.goto("/ur");
  const wheels = page.locator("[data-wheel-strip]");
  const order = await wheels.evaluateAll((strips) =>
    strips
      .map((s) => ({
        x: s.getBoundingClientRect().left,
        digit: Math.round(-new DOMMatrix(getComputedStyle(s).transform).m42 / 72),
      }))
      .sort((a, b) => a.x - b.x)
      .map((s) => s.digit)
      .join(""),
  );
  expect(order).toBe("199");
});

test("every other screen offers the Urdu Home", async ({ page }) => {
  for (const url of ["/sample", "/manual"]) {
    await page.goto(url);
    await expect(page.getByRole("link", { name: "اردو" })).toHaveAttribute("href", "/ur");
  }
  // The result screen is the exception (decided 20 Dec): it switches the same result to Urdu.
  await page.goto("/result?sample=close");
  await expect(page.getByRole("link", { name: "اردو" })).toHaveAttribute(
    "href",
    "/result?sample=close&lang=ur",
  );
});

test("the Urdu Home fits the screen without sideways scrolling", async ({ page }) => {
  await page.goto("/ur");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
