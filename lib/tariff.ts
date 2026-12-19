// Tariff rates and rules for residential A-1 consumers.
// Every value is copied from TARIFF.md (checked 16 Dec 2026). Never change a value here
// without changing TARIFF.md first, with a new source and date.
// All rupee results are estimates of energy plus fixed charges only, excluding taxes and
// adjustments (TARIFF.md T5). Functions return raw numbers. The UI rounds for display.

export const TARIFF = {
  source: "S.R.O. 279(I)/2026, IESCO tariff guide",
  checked: "2026-12-16",

  // TARIFF.md T1: who is protected.
  protectedLimitUnits: 200,
  lookbackMonths: 6,
  touLoadThresholdKw: 5,

  // TARIFF.md T6: a reading gap above this many days is flagged as late.
  lateReadingGapDays: 30,

  // TARIFF.md T3: A-1(a), sanctioned load below 5 kW. Rates in Rs/kWh, fixed in Rs/kW/month.
  // Each slab covers units up to and including upTo.
  protectedSlabs: [
    { upTo: 100, rate: 10.54, fixedPerKw: 200 },
    { upTo: 200, rate: 13.01, fixedPerKw: 300 },
  ],
  unprotectedSlabs: [
    { upTo: 100, rate: 22.44, fixedPerKw: 275 },
    { upTo: 200, rate: 28.91, fixedPerKw: 300 },
    { upTo: 300, rate: 33.10, fixedPerKw: 350 },
    { upTo: 400, rate: 36.46, fixedPerKw: 400 },
    { upTo: 500, rate: 38.95, fixedPerKw: 500 },
    { upTo: 600, rate: 40.22, fixedPerKw: 675 },
    { upTo: 700, rate: 41.85, fixedPerKw: 675 },
    { upTo: Infinity, rate: 47.20, fixedPerKw: 675 },
  ],

  // TARIFF.md T4: A-1(b) Time of Use, 5 kW and above. Display only, never protected.
  tou: { peakRate: 46.85, offPeakRate: 34.53, fixedPerKw: 675 },
} as const;

export type Slab = { upTo: number; rate: number; fixedPerKw: number };

function checkUnits(units: number) {
  if (!Number.isFinite(units) || units < 0) {
    throw new RangeError(`Units must be a number of 0 or more, got ${units}`);
  }
}

function checkLoad(loadKw: number) {
  if (!Number.isFinite(loadKw) || loadKw <= 0) {
    throw new RangeError(`Sanctioned load must be above 0 kW, got ${loadKw}`);
  }
}

// TARIFF.md T2: an unprotected month is billed entirely at the slab its total falls in.
// Lookup by upper bound, so fractional units such as 200.4 land in the 201-300 slab.
export function unprotectedSlab(units: number): Slab {
  checkUnits(units);
  const slab = TARIFF.unprotectedSlabs.find((s) => units <= s.upTo);
  // The last slab has upTo = Infinity, so find() always returns a slab for valid units.
  return slab as Slab;
}

// SPEC.md 4.3, C_prot(u). TARIFF.md T2: protected consumers keep the one previous slab
// benefit, so the first 100 units are at the 1-100 rate and units 101-200 at the 101-200 rate.
// The fixed charge uses the rate of the slab the month falls in (TARIFF.md T3).
export function protectedCost(units: number, loadKw: number): number {
  checkUnits(units);
  checkLoad(loadKw);
  const [first, second] = TARIFF.protectedSlabs;
  if (units > second.upTo) {
    throw new RangeError(
      `Protected cost applies only up to ${second.upTo} units, got ${units}`,
    );
  }
  const energy =
    first.rate * Math.min(units, first.upTo) +
    second.rate * Math.max(units - first.upTo, 0);
  const fixedPerKw = units <= first.upTo ? first.fixedPerKw : second.fixedPerKw;
  return energy + fixedPerKw * loadKw;
}

// SPEC.md 4.3, C_unprot(u). TARIFF.md T2: no slab benefit, all units at one rate.
export function unprotectedCost(units: number, loadKw: number): number {
  checkLoad(loadKw);
  const slab = unprotectedSlab(units);
  return slab.rate * units + slab.fixedPerKw * loadKw;
}

export type ProtectedStatus = {
  isProtected: boolean;
  // Months before the judged month of the newest month above the limit, or null if none.
  crossingMonthsAgo: number | null;
};

// TARIFF.md T1: protected only if the judged month and each of the 6 months before it are
// at or under 200 units. The input is newest first: index 0 is the month being judged.
// Entries older than the look-back window are ignored, so a crossing 7 months back no
// longer counts. Missing months must be filled in by the caller before this is called.
export function protectedStatus(unitsNewestFirst: readonly number[]): ProtectedStatus {
  unitsNewestFirst.forEach(checkUnits);
  const window = unitsNewestFirst.slice(0, TARIFF.lookbackMonths + 1);
  const index = window.findIndex((units) => units > TARIFF.protectedLimitUnits);
  return {
    isProtected: index === -1,
    crossingMonthsAgo: index === -1 ? null : index,
  };
}

export type Eligibility = "eligible" | "tou" | "lifeline";

// SPEC.md 6, first check after reading a bill. TARIFF.md T1 and T4: tariff A-1(b) Time of
// Use, or a sanctioned load of 5 kW or more, is never protected, so the app stops there.
// TARIFF.md T2: lifeline is out of scope for v1, so it gets a note and the manual flow.
// The Time of Use check runs first. An empty tariff code (manual entry) uses the load only.
// Codes are matched as whole words with optional spaces or hyphens, because bill photos
// give "A-1(b)", "A1 (b)" and similar. "Non-ToU" and "Non Time of Use" describe the
// protected A-1(a) class (TARIFF.md T1), so those phrases are removed before matching.
const TOU_CODE = /\ba\s*-?\s*1\s*\(\s*b\s*\)/;
const TOU_WORDS = /\b(tou|time\s+of\s+use)\b/;
const NON_TOU_WORDS = /\bnon[\s-]*(tou|time\s+of\s+use)\b/g;

export function eligibility(bill: { tariffCode: string; sanctionedLoadKw: number }): Eligibility {
  checkLoad(bill.sanctionedLoadKw);
  const code = bill.tariffCode.toLowerCase().replace(NON_TOU_WORDS, " ");
  if (
    TOU_CODE.test(code) ||
    TOU_WORDS.test(code) ||
    bill.sanctionedLoadKw >= TARIFF.touLoadThresholdKw
  ) {
    return "tou";
  }
  if (code.includes("lifeline")) return "lifeline";
  return "eligible";
}
