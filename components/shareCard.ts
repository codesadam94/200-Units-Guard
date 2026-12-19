// WhatsApp share card, Figma frame "5 WhatsApp share card (export at 3x)": 1080 x 1080 px.
// It is drawn on a canvas in the browser, because the browser shapes Nastaliq Urdu correctly
// and server image tools do not. Positions are frame 5's, which is laid out at 720 px, so
// every number below is scaled by 1.5. The card carries no rupee figure, only units.
const SIZE = 1080;
const S = SIZE / 720;
export const SHARE_DOMAIN = "200-units-guard.vercel.app";

export function shareLines(unitsLeft: number) {
  return {
    // Frame 5, word for word, with the number filled in.
    urdu: `اس مہینے صرف ${unitsLeft} یونٹ باقی ہیں`,
    english: `${unitsLeft} ${unitsLeft === 1 ? "unit" : "units"} left this month before our bill jumps.`,
    link: `Check yours: ${SHARE_DOMAIN}`,
  };
}

// The message that goes with the image, or alone where a phone cannot share images.
export function shareText(unitsLeft: number): string {
  const lines = shareLines(unitsLeft);
  return `${lines.urdu}\n${lines.english}\nCheck yours: https://${SHARE_DOMAIN}`;
}

function roundRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

// The page's own font stacks (next/font), so the card uses exactly the fonts on screen.
function fontStack(variable: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || fallback;
}

// The first family of a stack: the web font itself. next/font adds "Fallback" faces that
// point at local(Arial) and local(Times New Roman), which Android phones and Linux do not
// have, so loading the whole stack can fail. Only the web font is loaded before drawing.
function firstFamily(stack: string): string {
  return stack.split(",")[0].trim();
}

export async function drawShareCard(canvas: HTMLCanvasElement, unitsLeft: number) {
  const sans = fontStack("--font-archivo", "sans-serif");
  const narrow = fontStack("--font-archivo-narrow", sans);
  const urdu = fontStack("--font-noto-urdu", "serif");
  const lines = shareLines(unitsLeft);
  const urduFont = `600 ${48 * S}px ${urdu}`;
  const digitFont = `700 ${100 * S}px ${narrow}`;
  // The Urdu font is not preloaded (app/layout.tsx), so wait for it before drawing. A font
  // that fails to load never stops the card: it is drawn with whatever font is there.
  await Promise.allSettled([
    document.fonts.load(`600 ${48 * S}px ${firstFamily(urdu)}`, lines.urdu),
    document.fonts.load(`700 ${100 * S}px ${firstFamily(narrow)}`, "0123456789"),
    document.fonts.load(`600 ${26 * S}px ${firstFamily(sans)}`, lines.link),
  ]);

  canvas.width = SIZE;
  canvas.height = SIZE;
  const c = canvas.getContext("2d");
  if (!c) return;

  // Ink background (DESIGN.md colour tokens).
  c.fillStyle = "#18212b";
  c.fillRect(0, 0, SIZE, SIZE);

  c.textBaseline = "alphabetic";
  c.fillStyle = "#c3cac4";
  c.font = `600 ${22 * S}px ${sans}`;
  c.fillText("200 Units Guard", 56 * S, 78 * S);

  // Meter register: bezel, three wheels, the last in phase red (DESIGN.md components).
  roundRect(c, 59 * S, 213 * S, 356 * S, 184 * S, 16 * S, "#c7cdc6");
  const digits = String(unitsLeft).padStart(3, "0").slice(-3);
  digits.split("").forEach((digit, i) => {
    const x = (79 + i * 108) * S;
    const y = 233 * S;
    const w = 100 * S;
    const h = 144 * S;
    const red = i === digits.length - 1;
    const gradient = c.createLinearGradient(0, y, 0, y + h);
    gradient.addColorStop(0, red ? "#8e1f1a" : "#14171a");
    gradient.addColorStop(0.5, red ? "#d2453c" : "#3a4148");
    gradient.addColorStop(1, red ? "#8e1f1a" : "#14171a");
    roundRect(c, x, y, w, h, 8 * S, gradient);
    c.fillStyle = "#f8faf7";
    c.font = digitFont;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(digit, x + w / 2, y + h / 2 + 4 * S);
  });

  // The Urdu line, right to left and right-aligned as on frame 5.
  c.textBaseline = "alphabetic";
  c.direction = "rtl";
  c.textAlign = "right";
  c.fillStyle = "#f8faf7";
  c.font = urduFont;
  c.fillText(lines.urdu, 663 * S, 528 * S);

  c.direction = "ltr";
  c.textAlign = "left";
  c.fillStyle = "#dde2de";
  c.font = `400 ${26 * S}px ${sans}`;
  c.fillText(lines.english, 56 * S, 597 * S);

  c.fillStyle = "#e3a20b";
  c.font = `600 ${26 * S}px ${sans}`;
  c.fillText(lines.link, 56 * S, 660 * S);
}
