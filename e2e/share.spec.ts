import { test, expect, type Page } from "@playwright/test";

// Build step 8: the WhatsApp share card, Figma frame 5, drawn at 1080 x 1080 in the browser.

async function openCard(page: Page) {
  await page.goto("/result?sample=close");
  await page.getByRole("button", { name: "Share on WhatsApp" }).click();
  const dialog = page.getByRole("dialog", { name: "Share card" });
  await expect(dialog.getByRole("img", { name: "Share card: 6 units left" })).toBeVisible();
  return dialog;
}

test("the card is a 1080 px frame 5 image with the right number and Urdu", async ({ page }) => {
  const dialog = await openCard(page);
  const card = dialog.getByRole("img", { name: "Share card: 6 units left" });
  const facts = await card.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const c = canvas.getContext("2d")!;
    c.drawImage(img, 0, 0);
    const at = (x: number, y: number) => Array.from(c.getImageData(x, y, 1, 1).data.slice(0, 3));
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      background: at(10, 10), // ink #18212b
      bezel: at(100, 330), // #c7cdc6
      // Last wheel at its vertical middle, left of the digit: the bright red of the gradient.
      redWheel: at(452, 457),
      urduFontLoaded: [...document.fonts].some(
        (f) => f.family.includes("Nastaliq") && f.status === "loaded",
      ),
    };
  });
  expect(facts.width).toBe(1080);
  expect(facts.height).toBe(1080);
  expect(facts.background).toEqual([24, 33, 43]);
  expect(facts.bezel).toEqual([199, 205, 198]);
  expect(facts.redWheel[0]).toBeGreaterThan(180);
  expect(facts.redWheel[1]).toBeLessThan(100);
  expect(facts.urduFontLoaded).toBe(true);
});

test("without a share sheet, the message opens in WhatsApp and the image can be saved", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true });
  });
  const dialog = await openCard(page);
  const send = dialog.getByRole("link", { name: "Send on WhatsApp" });
  const href = await send.getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/\?text=/);
  const message = decodeURIComponent(href!.split("text=")[1]);
  expect(message).toContain("اس مہینے صرف 6 یونٹ باقی ہیں");
  expect(message).toContain("6 units left this month before our bill jumps.");
  expect(message).toContain("https://200-units-guard.vercel.app");
  await expect(dialog.getByRole("link", { name: "Save image" })).toHaveAttribute(
    "download",
    "200-units-guard.png",
  );
});

test("a phone with a share sheet sends the card image and the message", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { shared?: { files: number; text: string; type: string } };
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", {
      value: async (data: ShareData) => {
        w.shared = { files: data.files?.length ?? 0, text: data.text ?? "", type: data.files?.[0]?.type ?? "" };
      },
      configurable: true,
    });
  });
  const dialog = await openCard(page);
  await dialog.getByRole("button", { name: "Send on WhatsApp" }).click();
  const shared = await page.evaluate(
    () => (window as unknown as { shared?: { files: number; text: string; type: string } }).shared,
  );
  expect(shared).toEqual({
    files: 1,
    type: "image/png",
    text: expect.stringContaining("6 units left this month before our bill jumps."),
  });
});

test("the card is still drawn when a font fails to load, as on Android", async ({ page }) => {
  // Android and Linux lack Arial and Times New Roman, so next/font's local() fallback faces
  // fail and document.fonts.load can reject. That must never stop the card.
  await page.addInitScript(() => {
    document.fonts.load = () => Promise.reject(new DOMException("No local font", "NetworkError"));
  });
  await openCard(page);
});

test("Escape closes the card and focus returns to the share button", async ({ page }) => {
  await openCard(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Share on WhatsApp" })).toBeFocused();
});

test("no share card for a household already on unprotected rates", async ({ page }) => {
  await page.goto(
    "/result?disco=LESCO&load=3&last=5000&lastDate=2026-11-12&now=5090&today=2026-11-27&bills=150,160,212,170,165,140",
  );
  await expect(page.getByRole("heading", { name: /unprotected rates until/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share on WhatsApp" })).toHaveCount(0);
});
