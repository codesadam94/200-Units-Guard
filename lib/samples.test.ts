// Unit tests for lib/samples.ts. Each sample must reproduce the numbers on its Figma frame
// ("2 Result, close to the line", "7 Result, comfortably safe", "4 Time of Use") through the
// same maths the app uses, and the Pick a sample copy must match frame "6 Pick a sample".
import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLES, sampleById } from "./samples.ts";
import type { Sample } from "./samples.ts";
import { crossingCost, forecastFromDates, readingGap } from "./forecast.ts";
import { eligibility, protectedStatus } from "./tariff.ts";

// The UI rounds the forecast to whole units, pace to 1 decimal and rupees to the nearest 50.
const oneDecimal = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);
const nearest50 = (rupees: number) => Math.round(rupees / 50) * 50;

function get(id: string): Sample {
  const sample = sampleById(id);
  assert.ok(sample, `sample "${id}" not found`);
  return sample;
}

function resultFor(sample: Sample) {
  const f = forecastFromDates({
    unitsUsed: sample.today.reading - sample.present_reading,
    lastReadingDate: sample.reading_date,
    todayDate: sample.today.date,
  });
  const cost = crossingCost({ forecastUnits: f.forecastUnits, loadKw: sample.sanctioned_load_kw });
  return { f, cost };
}

test("there are three samples in the frame 6 order", () => {
  assert.deepEqual(
    SAMPLES.map((s) => s.id),
    ["close", "safe", "tou"],
  );
});

test("frame 6 copy: Close to the line", () => {
  const s = get("close");
  assert.equal(s.title, "Close to the line");
  assert.equal(s.description, "194 units used, 5 days to the next reading.");
});

test("frame 6 copy: Comfortably safe", () => {
  const s = get("safe");
  assert.equal(s.title, "Comfortably safe");
  assert.equal(s.description, "89 units used halfway through the month.");
});

test("frame 6 copy: Large connection, 6 kW", () => {
  const s = get("tou");
  assert.equal(s.title, "Large connection, 6 kW");
  assert.equal(s.description, "Time of Use tariff. The 200 rule does not apply.");
});

test("sampleById returns undefined for an unknown id", () => {
  assert.equal(sampleById("nope"), undefined);
});

for (const sample of SAMPLES) {
  test(`${sample.id}: units this bill equal the reading difference`, () => {
    assert.equal(sample.units_this_bill, sample.present_reading - sample.previous_reading);
  });

  test(`${sample.id}: 12 months of history, newest first, starting with this bill`, () => {
    assert.equal(sample.history.length, 12);
    assert.equal(sample.history[0].month, "NOV 26");
    assert.equal(sample.history[0].units, sample.units_this_bill);
    assert.equal(sample.history[11].month, "DEC 25");
    for (const h of sample.history) assert.match(h.month, /^[A-Z]{3} \d{2}$/);
  });

  // Frames 2 and 7: "Your last bill covered 34 days. Readings on 9 Oct and 12 Nov."
  test(`${sample.id}: the last bill covered 34 days and is flagged late`, () => {
    assert.deepEqual(readingGap(sample.previous_reading_date, sample.reading_date), {
      days: 34,
      isLate: true,
    });
  });

  // Frame 2 history subtitle: "Under 200 every month. Closest call was June at 199."
  test(`${sample.id}: under 200 every month, closest call June at 199`, () => {
    const highest = sample.history.reduce((a, b) => (b.units > a.units ? b : a));
    assert.deepEqual(highest, { month: "JUN 26", units: 199 });
    assert.equal(protectedStatus(sample.history.map((h) => h.units)).isProtected, true);
  });
}

// Frame "2 Result, close to the line": IESCO bill, last read 12 Nov, today 7 Dec. Wheels 006,
// forecast 233, pace 7.8 a day, safe pace until 12 Dec 1.2 a day, crossing costs Rs 24,100.
test("close: reproduces the frame 2 numbers", () => {
  const s = get("close");
  const { f, cost } = resultFor(s);
  assert.equal(f.unitsLeft, 6);
  assert.equal(f.daysElapsed, 25);
  assert.equal(f.daysLeft, 5);
  assert.equal(Math.round(f.forecastUnits), 233);
  assert.equal(oneDecimal(f.dailyRate), 7.8);
  assert.equal(oneDecimal(f.safeDailyRate), 1.2);
  assert.equal(f.nextReadingDate, "2026-12-12");
  assert.equal(f.verdict, "danger");
  assert.ok(f.daysUntilCross !== null && f.daysUntilCross < 1, "crosses 200 tomorrow");
  assert.equal(cost.month1Units, 233);
  assert.equal(nearest50(cost.total), 24100);
});

// Frame "7 Result, comfortably safe": last read 12 Nov, today 27 Nov. Wheels 111, forecast
// 178, pace 5.9 a day, safe pace 7.4 a day, crossing would cost Rs 23,050 at 201 units.
test("safe: reproduces the frame 7 numbers", () => {
  const s = get("safe");
  const { f, cost } = resultFor(s);
  assert.equal(f.unitsLeft, 111);
  assert.equal(f.daysElapsed, 15);
  assert.equal(f.daysLeft, 15);
  assert.equal(Math.round(f.forecastUnits), 178);
  assert.equal(oneDecimal(f.dailyRate), 5.9);
  assert.equal(oneDecimal(f.safeDailyRate), 7.4);
  assert.equal(f.verdict, "safe");
  assert.equal(cost.month1Units, 201);
  assert.equal(nearest50(cost.total), 23050);
});

// Frame "4 Time of Use": "a sanctioned load of 6 kW on tariff A-1(b)", so the rule does not apply.
test("tou: stops at the eligibility gate as Time of Use", () => {
  const s = get("tou");
  assert.equal(s.sanctioned_load_kw, 6);
  assert.equal(s.tariff_code, "A-1(b)");
  assert.equal(
    eligibility({ tariffCode: s.tariff_code, sanctionedLoadKw: s.sanctioned_load_kw }),
    "tou",
  );
});

test("close and safe are eligible A-1(a) bills at 2 kW", () => {
  for (const id of ["close", "safe"]) {
    const s = get(id);
    assert.equal(
      eligibility({ tariffCode: s.tariff_code, sanctionedLoadKw: s.sanctioned_load_kw }),
      "eligible",
    );
    assert.equal(s.sanctioned_load_kw, 2);
  }
});
