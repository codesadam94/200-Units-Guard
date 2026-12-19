// Unit tests for lib/forecast.ts. Expected values come from TESTS.md and from the Figma
// result frames ("2 Result, close to the line" and "7 Result, comfortably safe").
// TESTS.md D prints rates to 3 decimals, so rates and units use a 0.001 tolerance.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  crossingCost,
  daysBetween,
  forecast,
  forecastFromDates,
  readingGap,
} from "./forecast.ts";

function assertNear(actual: number | null, expected: number, tolerance = 0.001) {
  assert.ok(
    actual !== null && Math.abs(actual - expected) <= tolerance,
    `expected ${expected}, got ${actual}`,
  );
}

// TESTS.md D. Forecast on a 30-day cycle
test("D: safe sample, 89 units in 15 days", () => {
  const f = forecast({ unitsUsed: 89, daysElapsed: 15 });
  assertNear(f.dailyRate, 5.933);
  assertNear(f.forecastUnits, 178.0);
  assert.equal(f.unitsLeft, 111);
  assert.equal(f.daysLeft, 15);
  assertNear(f.safeDailyRate, 7.4);
  assert.equal(f.verdict, "safe");
  assert.equal(f.cutPerDay, null);
});

test("D: mid-month danger, 108 units in 15 days, cut 1.067 a day", () => {
  const f = forecast({ unitsUsed: 108, daysElapsed: 15 });
  assertNear(f.dailyRate, 7.2);
  assertNear(f.forecastUnits, 216.0);
  assert.equal(f.unitsLeft, 92);
  assertNear(f.safeDailyRate, 6.133);
  assert.equal(f.verdict, "danger");
  assertNear(f.cutPerDay, 1.067);
});

test("D: danger sample, 194 units in 25 days, cut 6.560 a day", () => {
  const f = forecast({ unitsUsed: 194, daysElapsed: 25 });
  assertNear(f.dailyRate, 7.76);
  assertNear(f.forecastUnits, 232.8);
  assert.equal(f.unitsLeft, 6);
  assert.equal(f.daysLeft, 5);
  assertNear(f.safeDailyRate, 1.2);
  assert.equal(f.verdict, "danger");
  assertNear(f.cutPerDay, 6.56);
});

// Days until the 200th unit at the current pace: 6 units left at 7.76 a day is 0.773 days,
// which the Figma close frame words as "you will cross 200 tomorrow".
test("D: danger sample crosses 200 in 0.773 days", () => {
  assertNear(forecast({ unitsUsed: 194, daysElapsed: 25 }).daysUntilCross, 0.773);
});

// TESTS.md D thresholds: forecast <= 180 Safe, 180 < forecast <= 200 Close, above 200 Danger.
test("D threshold: a forecast of exactly 180 is safe", () => {
  const f = forecast({ unitsUsed: 90, daysElapsed: 15 });
  assert.equal(f.forecastUnits, 180);
  assert.equal(f.verdict, "safe");
});

test("D threshold: a forecast of exactly 200 is close, not danger", () => {
  // 100 / 15 * 30 gives 200.00000000000003 in floating point, so this guards the order of
  // the arithmetic as well as the threshold.
  const f = forecast({ unitsUsed: 100, daysElapsed: 15 });
  assert.equal(f.forecastUnits, 200);
  assert.equal(f.verdict, "close");
  assert.equal(f.cutPerDay, null);
});

test("D threshold: a forecast of 202 is danger", () => {
  assert.equal(forecast({ unitsUsed: 101, daysElapsed: 15 }).verdict, "danger");
});

test("an overdue reading never forecasts below the units already used", () => {
  const f = forecast({ unitsUsed: 210, daysElapsed: 35 });
  assert.equal(f.forecastUnits, 210);
  assert.equal(f.daysLeft, 0);
  assert.equal(f.safeDailyRate, null);
  assert.equal(f.unitsLeft, -10);
  assert.equal(f.daysUntilCross, 0);
  assert.equal(f.verdict, "danger");
});

test("zero use so far never crosses", () => {
  const f = forecast({ unitsUsed: 0, daysElapsed: 10 });
  assert.equal(f.forecastUnits, 0);
  assert.equal(f.daysUntilCross, null);
  assert.equal(f.verdict, "safe");
});

test("forecast rejects 0 days elapsed", () => {
  assert.throws(() => forecast({ unitsUsed: 10, daysElapsed: 0 }), RangeError);
});

test("forecast rejects negative units", () => {
  assert.throws(() => forecast({ unitsUsed: -1, daysElapsed: 10 }), RangeError);
});

test("forecast rejects a value that is not a number", () => {
  assert.throws(() => forecast({ unitsUsed: Number.NaN, daysElapsed: 10 }), RangeError);
});

test("forecast rejects a cycle of 0 days", () => {
  assert.throws(() => forecast({ unitsUsed: 10, daysElapsed: 5, cycleDays: 0 }), RangeError);
});

// Date helpers. Dates are date-only ISO strings, counted in whole days.
test("daysBetween counts 12 Nov to 7 Dec as 25 days", () => {
  assert.equal(daysBetween("2026-11-12", "2026-12-07"), 25);
});

test("addDays puts 30 days after 12 Nov on 12 Dec", () => {
  assert.equal(addDays("2026-11-12", 30), "2026-12-12");
});

test("daysBetween rejects a date that does not exist", () => {
  assert.throws(() => daysBetween("2026-02-30", "2026-03-01"), RangeError);
});

test("daysBetween rejects a date that is not YYYY-MM-DD", () => {
  assert.throws(() => daysBetween("12/11/2026", "2026-12-07"), RangeError);
});

// Figma frame "2 Result, close to the line": last read 12 Nov, today 7 Dec, 194 used.
// The frame shows 25 days, next reading in 5 days, safe pace until 12 Dec of 1.2, and 233.
test("Figma close frame: 194 units from 12 Nov to 7 Dec", () => {
  const f = forecastFromDates({
    unitsUsed: 194,
    lastReadingDate: "2026-11-12",
    todayDate: "2026-12-07",
  });
  assert.equal(f.daysElapsed, 25);
  assert.equal(f.daysLeft, 5);
  assert.equal(f.nextReadingDate, "2026-12-12");
  assertNear(f.safeDailyRate, 1.2);
  assertNear(f.forecastUnits, 232.8);
  assert.equal(f.verdict, "danger");
});

// Figma frame "7 Result, comfortably safe": last read 12 Nov, today 27 Nov, 89 used.
test("Figma safe frame: 89 units from 12 Nov to 27 Nov", () => {
  const f = forecastFromDates({
    unitsUsed: 89,
    lastReadingDate: "2026-11-12",
    todayDate: "2026-11-27",
  });
  assert.equal(f.daysElapsed, 15);
  assert.equal(f.daysLeft, 15);
  assertNear(f.forecastUnits, 178);
  assertNear(f.safeDailyRate, 7.4);
  assert.equal(f.verdict, "safe");
});

// SPEC.md 4.2: when the bill gives the next reading date, the cycle runs to that date.
test("a next reading date from the bill sets the cycle length", () => {
  const f = forecastFromDates({
    unitsUsed: 194,
    lastReadingDate: "2026-11-12",
    todayDate: "2026-12-07",
    nextReadingDate: "2026-12-14",
  });
  assert.equal(f.daysLeft, 7);
  assert.equal(f.nextReadingDate, "2026-12-14");
  // 194 units * 32 days / 25 days
  assertNear(f.forecastUnits, 248.32);
});

// TESTS.md C. Cost of crossing (SPEC 4.5 worked check), 2 kW load.
// Month 1: C_unprot(201) - C_prot(200) = 7,353.10 - 2,955.00 = 4,398.10
// Each of the next 6 months at 180: C_unprot(180) - C_prot(180) = 5,803.80 - 2,694.80 = 3,109.00
// Total: 4,398.10 + 6 x 3,109.00 = 23,052.10
test("C: crossing at 201 units costs 23,052.10 over 7 bills", () => {
  const c = crossingCost({ forecastUnits: 201, loadKw: 2 });
  assert.equal(c.month1Units, 201);
  assertNear(c.firstMonth, 4398.1, 0.01);
  assert.equal(c.followingMonthUnits, 180);
  assert.equal(c.followingMonths, 6);
  assertNear(c.perFollowingMonth, 3109.0, 0.01);
  assertNear(c.total, 23052.1, 0.01);
});

// The UI shows rupees rounded to the nearest Rs 50, as on the Figma frames.
function nearest50(rupees: number) {
  return Math.round(rupees / 50) * 50;
}

// Figma frame "2 Result, close to the line": "Rs 24,100 ... if you reach 233 units now".
// Month 1: 233 x 33.10 + 350 x 2 = 8,412.30, minus 2,955.00 = 5,457.30
// Total: 5,457.30 + 6 x 3,109.00 = 24,111.30, shown as Rs 24,100
test("Figma close frame: crossing at the 232.8 forecast costs about Rs 24,100", () => {
  const f = forecast({ unitsUsed: 194, daysElapsed: 25 });
  const c = crossingCost({ forecastUnits: f.forecastUnits, loadKw: 2 });
  assert.equal(c.month1Units, 233);
  assertNear(c.firstMonth, 5457.3, 0.01);
  assertNear(c.total, 24111.3, 0.01);
  assert.equal(nearest50(c.total), 24100);
});

// Figma frame "7 Result, comfortably safe": "Rs 23,050 ... at 201 units now".
// A forecast at or under 200 is costed as just crossing, at 201 units.
test("Figma safe frame: a 178 forecast is costed at 201 units, about Rs 23,050", () => {
  const f = forecast({ unitsUsed: 89, daysElapsed: 15 });
  const c = crossingCost({ forecastUnits: f.forecastUnits, loadKw: 2 });
  assert.equal(c.month1Units, 201);
  assertNear(c.total, 23052.1, 0.01);
  assert.equal(nearest50(c.total), 23050);
});

test("a forecast of 200.4 rounds to 200, so month 1 is still costed at 201", () => {
  assert.equal(crossingCost({ forecastUnits: 200.4, loadKw: 2 }).month1Units, 201);
});

test("crossingCost rejects a negative forecast", () => {
  assert.throws(() => crossingCost({ forecastUnits: -1, loadKw: 2 }), RangeError);
});

test("crossingCost rejects a load of 0 kW", () => {
  assert.throws(() => crossingCost({ forecastUnits: 201, loadKw: 0 }), RangeError);
});

// TESTS.md G. Late-reading flag, set when the gap is above 30 days
test("G: readings 2026-11-08 and 2026-12-08 are 30 days apart, not late", () => {
  assert.deepEqual(readingGap("2026-11-08", "2026-12-08"), { days: 30, isLate: false });
});

test("G: readings 2026-11-05 and 2026-12-09 are 34 days apart, late", () => {
  assert.deepEqual(readingGap("2026-11-05", "2026-12-09"), { days: 34, isLate: true });
});

// Figma result frames: "Your last bill covered 34 days. Readings on 9 Oct and 12 Nov."
test("Figma late-reading block: 9 Oct to 12 Nov is 34 days, late", () => {
  assert.deepEqual(readingGap("2026-10-09", "2026-11-12"), { days: 34, isLate: true });
});

test("readingGap rejects a present reading before the previous one", () => {
  assert.throws(() => readingGap("2026-12-09", "2026-11-05"), RangeError);
});

test("forecastFromDates rejects today before the last reading", () => {
  assert.throws(
    () =>
      forecastFromDates({
        unitsUsed: 10,
        lastReadingDate: "2026-12-07",
        todayDate: "2026-12-01",
      }),
    RangeError,
  );
});
