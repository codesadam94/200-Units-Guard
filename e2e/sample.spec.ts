import { test, expect, type Page } from "@playwright/test";

// Build step 4: "Try a sample bill" end to end from the cached data in lib/samples.ts.
// Numbers are those of Figma frames 2, 7 and 4.

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test("Home leads to Pick a sample, which shows the three frame 6 households", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Try a sample bill" }).click();
  await expect(page).toHaveURL(/\/sample$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pick a sample household");
  await expect(page.getByText("Sample households based on a typical IESCO bill.")).toBeVisible();
  for (const [title, line] of [
    ["Close to the line", "194 units used, 5 days to the next reading."],
    ["Comfortably safe", "89 units used halfway through the month."],
    ["Large connection, 6 kW", "Time of Use tariff. The 200 rule does not apply."],
  ]) {
    const card = page.getByRole("link", { name: new RegExp(title) });
    await expect(card).toBeVisible();
    await expect(card).toContainText(line);
  }
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(errors).toEqual([]);
});

test("Close to the line gives the frame 2 result with 12 bills and the late reading", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/sample");
  await page.getByRole("link", { name: /Close to the line/ }).click();
  await expect(page).toHaveURL(/\/result\?sample=close$/);
  await expect(page.getByText("IESCO bill, last read 12 Nov. Today is 7 Dec.")).toBeVisible();
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "At your pace you will cross 200 tomorrow." }),
  ).toBeVisible();
  await expect(page.getByText("233 forecast")).toBeVisible();
  await expect(page.getByText("Rs 24,100", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your last 12 bills" })).toBeVisible();
  await expect(page.getByText("Under 200 every month. Closest call was June at 199.")).toBeVisible();
  await expect(page.getByRole("listitem", { name: /units$/ })).toHaveCount(12);
  await expect(page.getByRole("heading", { name: "Your last bill covered 34 days" })).toBeVisible();
  await expect(page.getByText("Readings on 9 Oct and 12 Nov.", { exact: false })).toBeVisible();
  await expect(page.getByText("government Power Smart app", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Try another sample" }).click();
  await expect(page).toHaveURL(/\/sample$/);
  expect(errors).toEqual([]);
});

test("Comfortably safe gives the frame 7 result", async ({ page }) => {
  await page.goto("/result?sample=safe");
  await expect(page.getByText("IESCO bill, last read 12 Nov. Today is 27 Nov.")).toBeVisible();
  await expect(page.getByRole("img", { name: "111 units left" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "At your pace you will finish near 178." }),
  ).toBeVisible();
  await expect(page.getByText("5.9", { exact: true })).toBeVisible();
  await expect(page.getByText("7.4", { exact: true })).toBeVisible();
  await expect(page.getByText("Rs 23,050", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your last bill covered 34 days" })).toBeVisible();
});

test("the 6 kW sample stops at the Time of Use screen of frame 4", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/sample");
  await page.getByRole("link", { name: /Large connection, 6 kW/ }).click();
  await expect(page).toHaveURL(/\/result\?sample=tou$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The 200-unit rule does not apply to this connection.",
  );
  await expect(
    page.getByText("Your bill shows a sanctioned load of 6 kW on tariff A-1(b).", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("Rs 46.85", { exact: true })).toBeVisible();
  await expect(page.getByText("Rs 34.53", { exact: true })).toBeVisible();
  await expect(page.getByText("units left")).toHaveCount(0);
  await expect(page.getByRole("contentinfo")).toContainText("Rates from S.R.O. 279(I)/2026");
  await page.getByRole("link", { name: "Check a different bill" }).click();
  await expect(page).toHaveURL(/\/sample$/);
  await page.goto("/result?sample=tou");
  await page.getByRole("link", { name: "Back to start" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(errors).toEqual([]);
});

test("an unknown sample explains itself", async ({ page }) => {
  await page.goto("/result?sample=nope");
  await expect(page.getByRole("heading", { name: "We could not find that sample" })).toBeVisible();
  await page.getByRole("link", { name: "Pick a sample" }).click();
  await expect(page).toHaveURL(/\/sample$/);
});

// DESIGN.md (Motion): the wheels roll from 199 to the number. Each moving wheel fires one
// transitionend when its 800 ms roll finishes. 199 to 006 moves all three wheels.
async function countRolls(page: Page, url: string): Promise<number> {
  await page.addInitScript(() => {
    (window as unknown as { rolls: number }).rolls = 0;
    document.addEventListener("transitionend", (event) => {
      if (event.propertyName === "transform") (window as unknown as { rolls: number }).rolls += 1;
    });
  });
  await page.goto(url);
  await page.waitForTimeout(1500);
  return page.evaluate(() => (window as unknown as { rolls: number }).rolls);
}

test("the wheels roll from 199 to the units left", async ({ page }) => {
  expect(await countRolls(page, "/result?sample=close")).toBe(3);
  // The roll ends on 0, 0, 6: strips at 0, 0 and -6 x 72 px.
  const offsets = await page
    .locator("[data-wheel-strip]")
    .evaluateAll((strips) => strips.map((s) => new DOMMatrix(getComputedStyle(s).transform).m42));
  expect(offsets).toEqual([0, 0, -432]);
});

test("a wheel that starts and ends on the same digit stays still", async ({ page }) => {
  // 199 to 111: the first wheel shows 1 throughout, so only two wheels roll.
  expect(await countRolls(page, "/result?sample=safe")).toBe(2);
});

test("with reduced motion the number shows at once, with no roll", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await countRolls(page, "/result?sample=close")).toBe(0);
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible();
});

test("the final number is in the page before any script runs", async ({ request }) => {
  const html = await (await request.get("/result?sample=close")).text();
  expect(html).toContain('aria-label="6 units left"');
  expect(html).toContain("translateY(-432px)");
});

test("sample screens fit the screen without sideways scrolling", async ({ page }) => {
  for (const url of ["/sample", "/result?sample=close", "/result?sample=tou"]) {
    await page.goto(url);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
});
