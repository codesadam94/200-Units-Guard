import { test, expect } from "@playwright/test";

// CLAUDE.md build step 9: a tap always answers. While the result is worked out on the
// server, the loading state shows at once. The server answer is held back for 1.5 s here.
test("a slow result shows the loading state first", async ({ page }) => {
  await page.goto("/sample");
  // Next.js prefetches the loading state when a link comes into view. A person reads the
  // cards before tapping, so the test lets that prefetch finish first.
  await page.waitForLoadState("networkidle");
  await page.route("**/result?sample=close*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.getByRole("link", { name: /Close to the line/ }).click();
  await expect(page.getByRole("status")).toHaveText("Working out your units");
  await expect(page.getByRole("img", { name: "6 units left" })).toBeVisible({ timeout: 10_000 });
});
