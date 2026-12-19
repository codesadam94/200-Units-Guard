// Display formatting only. The maths lives in lib/tariff.ts and lib/forecast.ts and
// returns raw numbers. Rounding rules follow the Figma result frames: whole units for the
// forecast, 1 decimal for pace, rupees to the nearest Rs 50.

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function parts(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month: month - 1, day };
}

// "2026-11-12" -> "12 Nov"
export function dayMonth(iso: string): string {
  const { month, day } = parts(iso);
  return `${day} ${MONTHS_SHORT[month]}`;
}

// "2026-12-16" -> "16 Dec 2026"
export function dayMonthYear(iso: string): string {
  const { year, month, day } = parts(iso);
  return `${day} ${MONTHS_SHORT[month]} ${year}`;
}

// Urdu month names, as on the Urdu Home (app/ur/page.tsx), for the Urdu result screen.
const MONTHS_URDU = [
  "جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون",
  "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر",
];

// "2026-11-12" -> "12 نومبر"
export function urduDayMonth(iso: string): string {
  const { month, day } = parts(iso);
  return `${day} ${MONTHS_URDU[month]}`;
}

// "2026-12-16" -> "16 دسمبر 2026"
export function urduDate(iso: string): string {
  const { year, month, day } = parts(iso);
  return `${day} ${MONTHS_URDU[month]} ${year}`;
}

export function urduMonthName(month: number): string {
  return MONTHS_URDU[month];
}

// Month index 0 to 11 of an ISO date.
export function monthIndex(iso: string): number {
  return parts(iso).month;
}

// Month index moved by a number of months, wrapping round the year.
export function shiftMonth(month: number, by: number): number {
  return (((month + by) % 12) + 12) % 12;
}

export function monthName(month: number): string {
  return MONTHS_LONG[month];
}

export function monthLetter(month: number): string {
  return MONTHS_LONG[month][0];
}

// 18452 -> "18,452"
export function wholeNumber(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

// A meter reading as printed, decimals kept: 18452 -> "18,452", 3133.99 -> "3,133.99"
export function readingNumber(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

// 7.76 -> "7.8"
export function oneDecimal(value: number): string {
  return value.toFixed(1);
}

// Headline rupee figure, rounded to the nearest Rs 50 as in the Figma frames.
// 23052.10 -> "Rs 23,050"
export function rupeesRounded(value: number): string {
  return `Rs ${(Math.round(value / 50) * 50).toLocaleString("en-US")}`;
}

// Exact rupees for the worked check. 23052.1 -> "23,052.10"
export function rupeesExact(value: number): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// 6 -> "six", for counts written in sentences such as "the next six".
const COUNT_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export function countWord(count: number): string {
  return COUNT_WORDS[count] ?? String(count);
}

// "1 day" or "5 days"
export function days(count: number): string {
  return `${count} ${count === 1 ? "day" : "days"}`;
}

// Today's date in the user's own time zone as YYYY-MM-DD. Browser only.
export function localTodayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
