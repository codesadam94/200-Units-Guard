// "Check what we read" (Figma frame 3): the values read from a bill photo, as editable text,
// and the step from those values to a result URL. The result screen then runs the same
// checks and maths as typed-in numbers (app/manual/input.ts).
import type { Extraction } from "@/lib/extract";
import { eligibility } from "@/lib/tariff";
import { BILL_COUNT, MAX_BILLS, toQuery, validate } from "../manual/input";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// A month as a running count (year x 12 + month), so the month before is key - 1.
// Labels come back as "NOV 26" (the prompt) or as printed, such as "Nov25".
export function monthKey(label: string): number | null {
  const match = /^([A-Za-z]{3})[\s'-]*(\d{2}|\d{4})$/.exec(label.trim());
  if (!match) return null;
  const month = MONTHS.indexOf(match[1].toUpperCase());
  if (month === -1) return null;
  return (Number(match[2]) % 100) * 12 + month;
}

function keyFromDate(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(iso);
  return match ? (Number(match[1]) % 100) * 12 + Number(match[2]) - 1 : null;
}

// 309 -> "September 2025"
export function monthTitle(key: number): string {
  return `${MONTH_NAMES[key % 12]} ${2000 + Math.floor(key / 12)}`;
}

export type MonthValue = { key: number; units: string };

export type CheckValues = {
  disco: string;
  tariff: string;
  load: string;
  previous: string;
  present: string;
  presentDate: string; // YYYY-MM-DD
  previousDate: string; // YYYY-MM-DD or "", optional: most bills, such as IESCO's, do not print it
  units: string; // units this bill
  billMonth: number | null; // from a printed BILL MONTH, if the reading has one
  history: MonthValue[]; // months before the bill, newest first. Units "" when unclear.
  today: string; // today's meter reading, typed on this screen
};

function text(value: number | string | undefined): string {
  return value === undefined ? "" : String(value);
}

export function fromExtraction(extraction: Extraction): CheckValues {
  const bill = extraction.bill as Extraction["bill"] & { bill_month?: string };
  const billMonth = bill.bill_month ? monthKey(bill.bill_month) : null;
  const ownMonth = billMonth ?? keyFromDate(bill.reading_date ?? "");

  // Real IESCO bills list the 12 months before the bill, and the bill's own units only as
  // UNITS (2026-12-19). Months the photo showed but could not read come back without units.
  const months = new Map<number, string>();
  for (const h of bill.history ?? []) {
    const key = monthKey(h.month);
    if (key !== null) months.set(key, String(h.units));
  }
  for (const label of extraction.unclearMonths) {
    const key = monthKey(label);
    if (key !== null && !months.has(key)) months.set(key, "");
  }
  // If a history does include the bill's own month, units this bill is used for it instead.
  if (ownMonth !== null) months.delete(ownMonth);

  return {
    disco: bill.disco ?? "",
    tariff: bill.tariff_code ?? "",
    load: text(bill.sanctioned_load_kw),
    previous: text(bill.previous_reading),
    present: text(bill.present_reading),
    presentDate: bill.reading_date ?? "",
    previousDate: bill.previous_reading_date ?? "",
    units: text(bill.units_this_bill),
    billMonth,
    history: [...months.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([key, units]) => ({ key, units })),
    today: "",
  };
}

// Where "Looks right, show my units" goes, or why it cannot go yet.
export function resultQuery(
  values: CheckValues,
  todayIso: string,
): { href?: string; problems: string[] } {
  // SPEC.md 6, first check: Time of Use or 5 kW and above stops at the frame 4 screen.
  const load = Number(values.load.replace(/[\s,]/g, ""));
  const gate =
    Number.isFinite(load) && load > 0
      ? eligibility({ tariffCode: values.tariff, sanctionedLoadKw: load })
      : "eligible";
  if (gate === "tou") {
    const params = new URLSearchParams({ load: String(load), tariff: values.tariff });
    return { href: `/result?${params.toString()}`, problems: [] };
  }

  const problems: string[] = [];
  const ownMonth = values.billMonth ?? keyFromDate(values.presentDate);
  if (values.units.trim() === "") problems.push("Add the units for this bill.");

  // The bill's own month first, then each month before it, newest first, for as long as
  // the months run on without a gap. TARIFF.md T1 needs at least the last 6.
  const byKey = new Map(values.history.map((m) => [m.key, m.units]));
  const run: string[] = [values.units];
  if (ownMonth !== null) {
    for (let key = ownMonth - 1; run.length < MAX_BILLS; key--) {
      const units = byKey.get(key);
      if (units === undefined || units.trim() === "") break;
      run.push(units);
    }
    if (values.units.trim() !== "" && run.length < BILL_COUNT) {
      problems.push(
        `Add the units for ${monthTitle(ownMonth - run.length)} so we can check your last ${BILL_COUNT} bills.`,
      );
    }
  }

  // TESTS.md E and SPEC.md 6: lifeline also stops at once, before today's reading or any
  // missing month is asked for. The values read so far go along, so the note's manual flow
  // can fill the form with them.
  if (gate === "lifeline") {
    const params = new URLSearchParams({
      disco: values.disco,
      load: String(load),
      last: values.present,
      lastDate: values.presentDate,
      bills: values.units.trim() === "" ? "" : [...run].reverse().join(","),
      tariff: values.tariff,
    });
    return { href: `/result?${params.toString()}`, problems: [] };
  }

  const { input, errors } = validate(
    {
      disco: values.disco,
      tariff: values.tariff,
      load: values.load,
      last: values.present,
      lastDate: values.presentDate,
      // TESTS.md G: with the reading before this one, the result can flag a late reading.
      prevDate: values.previousDate,
      now: values.today,
      bills: run.reverse(),
    },
    todayIso,
  );
  // The bills message from the form is about its 6 boxes, so the one above replaces it.
  for (const [key, message] of Object.entries(errors)) {
    if (key === "bills" && problems.length > 0) continue;
    if (key === "lastDate" && values.presentDate === "") {
      problems.push("Add the reading date from your bill.");
      continue;
    }
    if (key === "last" && values.present === "") {
      problems.push("Add the present reading from your bill.");
      continue;
    }
    problems.push(message);
  }
  if (problems.length > 0 || !input) return { problems };
  return { href: `/result?${toQuery(input)}`, problems };
}
