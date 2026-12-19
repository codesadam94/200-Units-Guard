// Cached data for the three "Try a sample bill" households (CLAUDE.md build step 4,
// SPEC.md 8). The sample flow uses these records and makes no API call, so it works with no
// vision key (SPEC.md 10, SUBMISSION.md final checks).
//
// Each record uses the SPEC.md 6 extraction schema, the same shape a bill photo is read into,
// so samples and photos share one result path. Values match the Figma frames checked on
// 2026-12-19: "3 Check what we read", "8 Type it in", "2 Result, close to the line",
// "7 Result, comfortably safe", "4 Time of Use" and "6 Pick a sample" for the copy.
// The frames print history values only for Jun to Nov 2026. Dec 2025 to May 2026 were
// measured from the bar heights on frame 2, calibrated against the printed months.

export type HistoryMonth = { month: string; units: number };

// SPEC.md 6 extraction schema, plus the previous reading date, which the late-reading flag
// needs (TARIFF.md T6).
export type BillReading = {
  disco: string;
  tariff_code: string;
  bill_month?: string; // printed bill month, e.g. "NOV 26"
  reading_date: string; // date of the present reading, YYYY-MM-DD
  present_reading: number;
  previous_reading: number;
  previous_reading_date: string; // YYYY-MM-DD
  units_this_bill: number;
  history: HistoryMonth[]; // newest first, this bill's month first, up to 12 months
  sanctioned_load_kw: number;
  confidence: number; // 0 to 1. Hand-written samples are 1.
};

export type SampleId = "close" | "safe" | "tou";

export type Sample = BillReading & {
  id: SampleId;
  title: string; // "Pick a sample" card title, as on frame 6
  description: string; // "Pick a sample" card line, as on frame 6
  today: { date: string; reading: number }; // the mid-month meter reading for the result
};

// One redacted IESCO bill (frame 3): read 9 Oct and 12 Nov 2026, a 34-day cycle.
const IESCO_BILL: BillReading = {
  disco: "IESCO",
  tariff_code: "A-1(a)",
  bill_month: "NOV 26",
  reading_date: "2026-11-12",
  present_reading: 18452,
  previous_reading: 18271,
  previous_reading_date: "2026-10-09",
  units_this_bill: 181,
  history: [
    { month: "NOV 26", units: 181 },
    { month: "OCT 26", units: 171 },
    { month: "SEP 26", units: 188 },
    { month: "AUG 26", units: 193 },
    { month: "JUL 26", units: 197 },
    { month: "JUN 26", units: 199 },
    { month: "MAY 26", units: 175 },
    { month: "APR 26", units: 135 },
    { month: "MAR 26", units: 118 },
    { month: "FEB 26", units: 128 },
    { month: "JAN 26", units: 142 },
    { month: "DEC 25", units: 157 },
  ],
  sanctioned_load_kw: 2,
  confidence: 1,
};

export const SAMPLES: readonly Sample[] = [
  {
    ...IESCO_BILL,
    id: "close",
    title: "Close to the line",
    description: "194 units used, 5 days to the next reading.",
    // Frame 2: "Today is 7 Dec", 194 units used since the 12 Nov reading.
    today: { date: "2026-12-07", reading: 18646 },
  },
  {
    ...IESCO_BILL,
    id: "safe",
    title: "Comfortably safe",
    description: "89 units used halfway through the month.",
    // Frame 7: "Today is 27 Nov", 89 units used since the 12 Nov reading.
    today: { date: "2026-11-27", reading: 18541 },
  },
  {
    ...IESCO_BILL,
    id: "tou",
    title: "Large connection, 6 kW",
    description: "Time of Use tariff. The 200 rule does not apply.",
    // Frame 4: "a sanctioned load of 6 kW on tariff A-1(b)". The result stops at the
    // eligibility gate, so the readings are the shared bill's and are never shown.
    tariff_code: "A-1(b)",
    sanctioned_load_kw: 6,
    today: { date: "2026-12-07", reading: 18646 },
  },
];

export function sampleById(id: string): Sample | undefined {
  return SAMPLES.find((sample) => sample.id === id);
}
