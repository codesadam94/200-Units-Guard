// Unit tests for lib/tariff.ts. Expected values come from TESTS.md.
// Rupee values: energy plus fixed charge, sanctioned load 2 kW, tolerance 0.01 (TESTS.md header).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TARIFF,
  eligibility,
  protectedCost,
  protectedStatus,
  unprotectedCost,
  unprotectedSlab,
} from "./tariff.ts";

const LOAD_KW = 2;

function assertRupees(actual: number, expected: number) {
  assert.ok(
    Math.abs(actual - expected) <= 0.01,
    `expected Rs ${expected}, got Rs ${actual}`,
  );
}

// The constants in lib/tariff.ts must match TARIFF.md exactly. These tests read TARIFF.md
// itself, so a rate changed in one place and not the other fails the build.
const tariffMd = readFileSync(new URL("../TARIFF.md", import.meta.url), "utf8");
const tableRows = [
  ...tariffMd.matchAll(/^\| (Protected|Unprotected) \| ([^|]+) \| ([\d.]+) \| (\d+) \|\r?$/gm),
].map((m) => ({
  category: m[1],
  units: m[2].trim(),
  rate: Number(m[3]),
  fixedPerKw: Number(m[4]),
}));

function upperBound(units: string) {
  return units.startsWith("above") ? Infinity : Number(units.split("-")[1]);
}

test("TARIFF.md T3: protected slabs match the table", () => {
  const rows = tableRows.filter((r) => r.category === "Protected");
  assert.equal(rows.length, 2);
  assert.deepEqual(
    TARIFF.protectedSlabs,
    rows.map((r) => ({ upTo: upperBound(r.units), rate: r.rate, fixedPerKw: r.fixedPerKw })),
  );
});

test("TARIFF.md T3: unprotected slabs match the table", () => {
  const rows = tableRows.filter((r) => r.category === "Unprotected");
  assert.equal(rows.length, 8);
  assert.deepEqual(
    TARIFF.unprotectedSlabs,
    rows.map((r) => ({ upTo: upperBound(r.units), rate: r.rate, fixedPerKw: r.fixedPerKw })),
  );
});

test("TARIFF.md T4: Time of Use rates match", () => {
  const rates = /Peak ([\d.]+) Rs\/kWh, off-peak ([\d.]+) Rs\/kWh/.exec(tariffMd);
  const fixed = /Fixed (\d+) Rs\/kW\/month on the higher/.exec(tariffMd);
  assert.ok(rates && fixed, "Time of Use lines not found in TARIFF.md");
  assert.deepEqual(TARIFF.tou, {
    peakRate: Number(rates[1]),
    offPeakRate: Number(rates[2]),
    fixedPerKw: Number(fixed[1]),
  });
});

test("TARIFF.md T1: config values match", () => {
  const value = (name: string) => {
    const match = new RegExp(`${name} = "?([^"\\r\\n]+)"?`).exec(tariffMd);
    assert.ok(match, `${name} not found in TARIFF.md`);
    return match[1];
  };
  assert.equal(TARIFF.protectedLimitUnits, Number(value("PROTECTED_LIMIT_UNITS")));
  assert.equal(TARIFF.lookbackMonths, Number(value("LOOKBACK_MONTHS")));
  assert.equal(TARIFF.touLoadThresholdKw, Number(value("TOU_LOAD_THRESHOLD_KW")));
  assert.equal(TARIFF.source, value("TARIFF_SOURCE"));
  assert.equal(TARIFF.checked, value("TARIFF_CHECKED"));
});

// TESTS.md A. Protected cost C_prot(u)
test("A: protected cost at 50 units is 927.00", () => {
  assertRupees(protectedCost(50, LOAD_KW), 927.0);
});

test("A: protected cost at 100 units is 1,454.00", () => {
  assertRupees(protectedCost(100, LOAD_KW), 1454.0);
});

test("A: protected cost at 150 units is 2,304.50", () => {
  assertRupees(protectedCost(150, LOAD_KW), 2304.5);
});

test("A: protected cost at 200 units is 2,955.00", () => {
  assertRupees(protectedCost(200, LOAD_KW), 2955.0);
});

test("A: protected cost rejects units above the 200 limit", () => {
  assert.throws(() => protectedCost(201, LOAD_KW), RangeError);
});

test("A: protected cost rejects negative units", () => {
  assert.throws(() => protectedCost(-1, LOAD_KW), RangeError);
});

// TESTS.md B. Unprotected cost C_unprot(u), no slab benefit
test("B: unprotected cost at 100 units is 2,794.00", () => {
  assertRupees(unprotectedCost(100, LOAD_KW), 2794.0);
});

test("B: unprotected cost at 101 units is 3,519.91", () => {
  assertRupees(unprotectedCost(101, LOAD_KW), 3519.91);
});

test("B: unprotected cost at 180 units is 5,803.80", () => {
  assertRupees(unprotectedCost(180, LOAD_KW), 5803.8);
});

test("B: unprotected cost at 201 units is 7,353.10", () => {
  assertRupees(unprotectedCost(201, LOAD_KW), 7353.1);
});

test("B: unprotected cost at 250 units is 8,975.00", () => {
  assertRupees(unprotectedCost(250, LOAD_KW), 8975.0);
});

test("B: unprotected cost at 350 units is 13,561.00", () => {
  assertRupees(unprotectedCost(350, LOAD_KW), 13561.0);
});

// TESTS.md B boundary checks: 100 uses 1-100, 101 uses 101-200, 200 uses 101-200, 201 uses 201-300.
test("B boundary: 100 units fall in the 1-100 slab", () => {
  assert.equal(unprotectedSlab(100).upTo, 100);
});

test("B boundary: 101 units fall in the 101-200 slab", () => {
  assert.equal(unprotectedSlab(101).upTo, 200);
});

test("B boundary: 200 units fall in the 101-200 slab", () => {
  assert.equal(unprotectedSlab(200).upTo, 200);
});

test("B boundary: 201 units fall in the 201-300 slab", () => {
  assert.equal(unprotectedSlab(201).upTo, 300);
});

test("B boundary: a fractional 200.4 units falls in the 201-300 slab", () => {
  assert.equal(unprotectedSlab(200.4).upTo, 300);
});

test("B boundary: units above 700 fall in the top slab at 47.20", () => {
  assert.equal(unprotectedSlab(701).rate, 47.2);
});

test("B: unprotected cost rejects negative units", () => {
  assert.throws(() => unprotectedCost(-1, LOAD_KW), RangeError);
});

// TESTS.md E. Eligibility gate
// A load under 5 kW, so this row exercises the tariff code and not the load check.
test("E: tariff code A-1(b) is ineligible as Time of Use", () => {
  assert.equal(eligibility({ tariffCode: "A-1(b)", sanctionedLoadKw: 2 }), "tou");
});

test("E: a 5 kW sanctioned load is ineligible as Time of Use", () => {
  assert.equal(eligibility({ tariffCode: "", sanctionedLoadKw: 5 }), "tou");
});

test("E: 4.9 kW on A-1(a) is eligible", () => {
  assert.equal(eligibility({ tariffCode: "A-1(a)", sanctionedLoadKw: 4.9 }), "eligible");
});

test("E: a tariff code that mentions lifeline gets the lifeline note", () => {
  assert.equal(eligibility({ tariffCode: "A-1(a) Lifeline", sanctionedLoadKw: 1 }), "lifeline");
});

test("E: a tariff code that mentions ToU is ineligible whatever the load", () => {
  assert.equal(eligibility({ tariffCode: "A-1 ToU", sanctionedLoadKw: 2 }), "tou");
});

test("E: an OCR-style code A1 (b) without the hyphen is still Time of Use", () => {
  assert.equal(eligibility({ tariffCode: "A1 (b)", sanctionedLoadKw: 2 }), "tou");
});

test("E: a code spelling out Time of Use is ineligible", () => {
  assert.equal(eligibility({ tariffCode: "Time of Use", sanctionedLoadKw: 2 }), "tou");
});

test("E: an empty tariff code below 5 kW is eligible", () => {
  assert.equal(eligibility({ tariffCode: "", sanctionedLoadKw: 2 }), "eligible");
});

// TARIFF.md T1 names the protected class "Residential, Non-ToU tariff A-1(a)", so a code
// that says Non-ToU must never be read as Time of Use.
test("E: A-1(a) Non-ToU is eligible", () => {
  assert.equal(eligibility({ tariffCode: "A-1(a) Non-ToU", sanctionedLoadKw: 2 }), "eligible");
});

test("E: a code spelling out Non Time of Use is eligible", () => {
  assert.equal(eligibility({ tariffCode: "Non Time of Use", sanctionedLoadKw: 2 }), "eligible");
});

// TESTS.md F. Protected status from history, newest first, current month first
test("F: all months at 200 or under is protected", () => {
  assert.deepEqual(protectedStatus([180, 190, 170, 160, 150, 140, 130]), {
    isProtected: true,
    crossingMonthsAgo: null,
  });
});

test("F: a crossing 2 months ago is unprotected", () => {
  assert.deepEqual(protectedStatus([180, 190, 201, 160, 150, 140, 130]), {
    isProtected: false,
    crossingMonthsAgo: 2,
  });
});

test("F: a crossing 6 months ago is the last penalty month", () => {
  assert.deepEqual(protectedStatus([180, 190, 170, 160, 150, 140, 201]), {
    isProtected: false,
    crossingMonthsAgo: 6,
  });
});

test("F: a crossing 7 months ago is outside the window", () => {
  assert.deepEqual(protectedStatus([180, 190, 170, 160, 150, 140, 130, 201]), {
    isProtected: true,
    crossingMonthsAgo: null,
  });
});

test("F: exactly 200 in the current month is still protected", () => {
  assert.equal(protectedStatus([200, 190, 170, 160, 150, 140, 130]).isProtected, true);
});

test("F: the newest crossing is reported when there are two", () => {
  assert.equal(protectedStatus([180, 250, 170, 210, 150, 140, 130]).crossingMonthsAgo, 1);
});
