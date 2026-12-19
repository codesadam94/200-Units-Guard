// Forecast maths: daily rate, forecast at the next reading, daily budget and verdict.
// Formulas follow SPEC.md 4.2. Functions return raw numbers. The UI rounds for display
// (whole units for the forecast, 1 decimal for pace) and writes all the words.
import { TARIFF } from "./tariff.ts";

export const FORECAST = {
  // SPEC.md 4.2: assume a 30-day cycle unless the bill gives the next reading date.
  cycleDays: 30,
  // SPEC.md 4.2 verdict: a forecast at or under 180 is Safe, up to the 200 limit is Close.
  safeForecastUnits: 180,
} as const;

export type Verdict = "safe" | "close" | "danger";

export type Forecast = {
  dailyRate: number; // units a day so far
  forecastUnits: number; // units expected at the next reading, never below units used
  unitsLeft: number; // 200 minus units used, negative once over
  daysElapsed: number;
  daysLeft: number; // days to the next reading, 0 once it is due
  safeDailyRate: number | null; // units a day that still ends at 200, null when no days left
  cutPerDay: number | null; // only in danger: how much to cut a day to end at 200
  daysUntilCross: number | null; // days to reach 200 at the current pace, null at zero pace
  verdict: Verdict;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function checkNumber(name: string, value: number, allowZero: boolean) {
  if (!Number.isFinite(value) || value < 0 || (!allowZero && value === 0)) {
    const rule = allowZero ? "0 or more" : "above 0";
    throw new RangeError(`${name} must be a number ${rule}, got ${value}`);
  }
}

// Dates are date-only ISO strings (YYYY-MM-DD) counted in UTC, so the browser's time zone
// never shifts a day. A date that does not exist, such as 30 Feb, is rejected.
function parseIsoDate(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const time = Date.UTC(year, month, day);
    const date = new Date(time);
    if (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month &&
      date.getUTCDate() === day
    ) {
      return time;
    }
  }
  throw new RangeError(`Dates must be real calendar dates as YYYY-MM-DD, got "${iso}"`);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIsoDate(toIso) - parseIsoDate(fromIso)) / DAY_MS);
}

export function addDays(iso: string, days: number): string {
  if (!Number.isInteger(days)) {
    throw new RangeError(`Days must be a whole number, got ${days}`);
  }
  return new Date(parseIsoDate(iso) + days * DAY_MS).toISOString().slice(0, 10);
}

// SPEC.md 4.2:
//   daily rate      = units used / days elapsed
//   forecast        = daily rate * cycle days
//   units left      = 200 - units used
//   safe daily rate = units left / days left
// The forecast is computed as units * cycle / days, multiplying first, so that exact
// results such as 200 stay exact (100 / 15 * 30 would give 200.00000000000003 and flip
// the verdict). An overdue reading can push days elapsed past the cycle, so the forecast
// is never allowed below the units already used.
export function forecast(input: {
  unitsUsed: number;
  daysElapsed: number;
  cycleDays?: number;
}): Forecast {
  const { unitsUsed, daysElapsed, cycleDays = FORECAST.cycleDays } = input;
  checkNumber("Units used", unitsUsed, true);
  checkNumber("Days elapsed", daysElapsed, false);
  checkNumber("Cycle days", cycleDays, false);

  const limit = TARIFF.protectedLimitUnits;
  const dailyRate = unitsUsed / daysElapsed;
  const forecastUnits = Math.max(unitsUsed, (unitsUsed * cycleDays) / daysElapsed);
  const unitsLeft = limit - unitsUsed;
  const daysLeft = Math.max(0, cycleDays - daysElapsed);
  const safeDailyRate = daysLeft > 0 ? Math.max(0, unitsLeft) / daysLeft : null;

  // SPEC.md 4.2 verdict: Safe up to 180, Close up to 200, Danger above 200.
  let verdict: Verdict = "danger";
  if (forecastUnits <= FORECAST.safeForecastUnits) verdict = "safe";
  else if (forecastUnits <= limit) verdict = "close";

  // SPEC.md 4.2: in danger, show how much to cut per day, daily rate minus safe daily rate.
  const cutPerDay =
    verdict === "danger" && safeDailyRate !== null ? dailyRate - safeDailyRate : null;
  const daysUntilCross = dailyRate > 0 ? Math.max(0, unitsLeft) / dailyRate : null;

  return {
    dailyRate,
    forecastUnits,
    unitsLeft,
    daysElapsed,
    daysLeft,
    safeDailyRate,
    cutPerDay,
    daysUntilCross,
    verdict,
  };
}

// The same forecast from dates. SPEC.md 4.2: the cycle runs from the last reading to the
// next reading date when the bill gives one, otherwise 30 days.
export function forecastFromDates(input: {
  unitsUsed: number;
  lastReadingDate: string;
  todayDate: string;
  nextReadingDate?: string;
}): Forecast & { nextReadingDate: string } {
  const nextReadingDate =
    input.nextReadingDate ?? addDays(input.lastReadingDate, FORECAST.cycleDays);
  const result = forecast({
    unitsUsed: input.unitsUsed,
    daysElapsed: daysBetween(input.lastReadingDate, input.todayDate),
    cycleDays: daysBetween(input.lastReadingDate, nextReadingDate),
  });
  return { ...result, nextReadingDate };
}
