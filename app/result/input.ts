// One input for the result screen, whatever the numbers came from: the "Type it in" form or
// a cached sample. Step 5 bill photos will use fromBill too, since lib/samples.ts keeps the
// SPEC.md 6 extraction shape that a photo is read into.
import type { BillReading, Sample, SampleId } from "@/lib/samples";
import { monthIndex, shiftMonth } from "@/components/format";
import { toQuery, type ManualInput } from "../manual/input";

export type ResultBill = { units: number; month: number }; // month 0 to 11

export type ResultInput = {
  source: { kind: "manual"; query: string } | { kind: "sample"; id: SampleId };
  disco: string;
  tariffCode: string; // "" when typed in by hand
  loadKw: number;
  lastReading: number; // the present reading on the last bill
  lastDate: string; // its date, YYYY-MM-DD
  previousDate: string | null; // the reading before that, for the late-reading flag
  todayReading: number;
  todayDate: string;
  bills: ResultBill[]; // oldest first, the last bill at the end
};

// Typed in, or confirmed on the Check screen after a bill photo: 6 to 12 bills, the last one
// being the month of its reading date.
export function fromManual(input: ManualInput): ResultInput {
  const lastMonth = monthIndex(input.lastDate);
  return {
    source: { kind: "manual", query: toQuery(input) },
    disco: input.disco,
    tariffCode: input.tariffCode,
    loadKw: input.loadKw,
    lastReading: input.lastReading,
    lastDate: input.lastDate,
    previousDate: input.previousDate,
    todayReading: input.todayReading,
    todayDate: input.todayDate,
    bills: input.bills.map((units, i) => ({
      units,
      month: shiftMonth(lastMonth, i - (input.bills.length - 1)),
    })),
  };
}

const MONTH_LABELS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

// A bill in the SPEC.md 6 shape. Its history is newest first with labels such as "NOV 26".
function billsFromHistory(bill: BillReading): ResultBill[] {
  return [...bill.history]
    .reverse()
    .map((h) => ({ units: h.units, month: MONTH_LABELS.indexOf(h.month.slice(0, 3).toUpperCase()) }))
    .filter((b) => b.month !== -1);
}

export function fromSample(sample: Sample): ResultInput {
  return {
    source: { kind: "sample", id: sample.id },
    disco: sample.disco,
    tariffCode: sample.tariff_code,
    loadKw: sample.sanctioned_load_kw,
    lastReading: sample.present_reading,
    lastDate: sample.reading_date,
    previousDate: sample.previous_reading_date,
    todayReading: sample.today.reading,
    todayDate: sample.today.date,
    bills: billsFromHistory(sample),
  };
}
