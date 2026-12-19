// Forecast maths: daily rate, forecast at the next reading, daily budget, verdict and the
// cost of crossing 200. Formulas follow SPEC.md 4.2 and 4.4. Functions return raw numbers.
// The UI rounds for display (whole units for the forecast, 1 decimal for pace, the nearest
// Rs 50 for rupees) and writes all the words.
import { TARIFF, protectedCost, unprotectedCost } from "./tariff.ts";

export const FORECAST = {
  // SPEC.md 4.2: assume a 30-day cycle unless the bill gives the next reading date.
  cycleDays: 30,
  // SPEC.md 4.2 verdict: a forecast at or under 180 is Safe, up to the 200 limit is Close.
  safeForecastUnits: 180,
  // Cost of crossing: each month after the crossing month is costed at a flat 180 units,
  // as in the Figma result frames ("about 180 a month after") and TESTS.md C. Decided on
  // 2026-12-19 in place of SPEC.md 4.4's same-month-last-year estimate.
  followingMonthUnits: 180,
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

export type CrossingCost = {
  month1Units: number; // units costed in the crossing month
  firstMonth: number; // extra rupees in the crossing month
  followingMonthUnits: number; // units assumed in each later penalty month
  followingMonths: number; // number of later penalty months (TARIFF.md T1 look-back)
  perFollowingMonth: number; // extra rupees in each later penalty month
  total: number; // extra rupees over the crossing bill and the penalty months
};

// SPEC.md 4.4, cost of crossing the line:
//   total = [C_unprot(month 1) - C_prot(200)] + 6 x [C_unprot(180) - C_prot(180)]
// TARIFF.md T1: a month above 200 is unprotected, and so are the 6 after it.
// Month 1 is the forecast rounded to whole units, as the Figma close frame costs 233 for a
// 232.8 forecast. A forecast at or under 200 is costed as just crossing, at 201 units, as
// the Figma safe frame and the SPEC.md 4.5 worked check do.
export function crossingCost(input: { forecastUnits: number; loadKw: number }): CrossingCost {
  checkNumber("Forecast units", input.forecastUnits, true);
  const limit = TARIFF.protectedLimitUnits;
  const month1Units = Math.max(limit + 1, Math.round(input.forecastUnits));
  const firstMonth =
    unprotectedCost(month1Units, input.loadKw) - protectedCost(limit, input.loadKw);
  // SPEC.md 4.4 caps the later months at 200, the "you behave from now on" case.
  const followingMonthUnits = Math.min(FORECAST.followingMonthUnits, limit);
  const perFollowingMonth =
    unprotectedCost(followingMonthUnits, input.loadKw) -
    protectedCost(followingMonthUnits, input.loadKw);
  const followingMonths = TARIFF.lookbackMonths;
  return {
    month1Units,
    firstMonth,
    followingMonthUnits,
    followingMonths,
    perFollowingMonth,
    total: firstMonth + followingMonths * perFollowingMonth,
  };
}

// TARIFF.md T6: billing cycles longer than 30 days push units into upper slabs, so a gap
// above 30 days between the previous and present readings on the bill is flagged.
export function readingGap(
  previousIso: string,
  presentIso: string,
): { days: number; isLate: boolean } {
  const days = daysBetween(previousIso, presentIso);
  if (days < 0) {
    throw new RangeError(
      `The present reading (${presentIso}) is before the previous one (${previousIso})`,
    );
  }
  return { days, isLate: days > TARIFF.lateReadingGapDays };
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
