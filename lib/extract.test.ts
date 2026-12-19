// Unit tests for lib/extract.ts: checking what the vision model read from a bill photo
// before the "Check what we read" screen shows it (SPEC.md 6).
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkExtraction } from "./extract.ts";
import { SAMPLES } from "./samples.ts";

// The close sample's bill, exactly as the model should return it for a clean photo.
const { id, title, description, today, ...CLEAN } = SAMPLES[0];
void [id, title, description, today];

function withChanges(changes: Record<string, unknown>) {
  return { ...structuredClone(CLEAN), ...changes };
}

test("a clean reading passes with no problems", () => {
  const result = checkExtraction(structuredClone(CLEAN));
  assert.equal(result.complete, true);
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.unclearMonths, []);
  assert.deepEqual(result.bill, CLEAN);
});

test("numbers read as text with thousands commas are cleaned", () => {
  const result = checkExtraction(
    withChanges({ present_reading: "18,452", previous_reading: "18,271", units_this_bill: "181" }),
  );
  assert.equal(result.bill.present_reading, 18452);
  assert.equal(result.bill.previous_reading, 18271);
  assert.equal(result.bill.units_this_bill, 181);
  assert.equal(result.complete, true);
});

test("a present reading below the previous one is a problem", () => {
  const result = checkExtraction(withChanges({ present_reading: 18000, units_this_bill: 0 }));
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("present reading")), result.problems.join(" | "));
});

test("units that do not match the readings are a problem", () => {
  const result = checkExtraction(withChanges({ units_this_bill: 118 }));
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("118")), result.problems.join(" | "));
});

test("a date that is not YYYY-MM-DD is dropped and reported", () => {
  const result = checkExtraction(withChanges({ reading_date: "12/11/2026" }));
  assert.equal(result.bill.reading_date, undefined);
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("reading date")), result.problems.join(" | "));
});

test("a missing sanctioned load is reported", () => {
  const result = checkExtraction(withChanges({ sanctioned_load_kw: null }));
  assert.equal(result.bill.sanctioned_load_kw, undefined);
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("sanctioned load")), result.problems.join(" | "));
});

test("a sanctioned load of 0 kW is reported", () => {
  const result = checkExtraction(withChanges({ sanctioned_load_kw: 0 }));
  assert.equal(result.complete, false);
});

// Frame 3: "11 of 12 found. September is unclear on the photo."
test("a history month the model could not read is listed as unclear", () => {
  const history = structuredClone(CLEAN.history) as { month: string; units: number | null }[];
  history[2].units = null;
  const result = checkExtraction(withChanges({ history }));
  assert.deepEqual(result.unclearMonths, ["SEP 26"]);
  assert.equal(result.bill.history?.length, 11);
  assert.ok(result.problems.some((p) => p.includes("SEP 26")), result.problems.join(" | "));
});

test("history longer than 12 months keeps the newest 12", () => {
  const history = [...CLEAN.history, { month: "NOV 25", units: 150 }];
  const result = checkExtraction(withChanges({ history }));
  assert.equal(result.bill.history?.length, 12);
  assert.equal(result.bill.history?.[11].month, "DEC 25");
});

test("something that is not an object is not a bill", () => {
  const result = checkExtraction("not a bill");
  assert.equal(result.complete, false);
  assert.deepEqual(result.bill, {});
  assert.equal(result.problems.length, 1);
});

test("a low confidence reading asks the user to check every value", () => {
  const result = checkExtraction(withChanges({ confidence: 0.4 }));
  assert.ok(result.problems.some((p) => p.includes("check each value")), result.problems.join(" | "));
});

test("a missing disco and tariff code are reported but numbers still pass", () => {
  const result = checkExtraction(withChanges({ disco: "", tariff_code: null }));
  assert.equal(result.bill.disco, undefined);
  assert.equal(result.bill.tariff_code, undefined);
  assert.equal(result.bill.present_reading, 18452);
  assert.equal(result.complete, false);
});
