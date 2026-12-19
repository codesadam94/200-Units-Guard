// Unit tests for lib/tariff.ts. Expected values come from TESTS.md.
// Rupee values: energy plus fixed charge, sanctioned load 2 kW, tolerance 0.01 (TESTS.md header).
import { test } from "node:test";
import assert from "node:assert/strict";
import { protectedCost, unprotectedCost, unprotectedSlab } from "./tariff.ts";

const LOAD_KW = 2;

function assertRupees(actual: number, expected: number) {
  assert.ok(
    Math.abs(actual - expected) <= 0.01,
    `expected Rs ${expected}, got Rs ${actual}`,
  );
}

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
