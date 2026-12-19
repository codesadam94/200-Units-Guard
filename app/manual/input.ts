// Manual entry: parse and check what the user typed (or what the result URL carries) before
// any maths runs. lib/forecast.ts and lib/tariff.ts throw on bad input, so every rule here
// gives the user a plain message instead. The values travel in the URL, so the result opens
// in a private window with no stored data (CLAUDE.md, definition of done).
import { daysBetween } from "@/lib/forecast";
import { TARIFF, eligibility } from "@/lib/tariff";

export const BILL_COUNT = 6;
// A bill photo can give up to 12 months, all of which the result shows (Figma frame 2).
export const MAX_BILLS = 12;
const MAX_READING_AGE_DAYS = 60;
const MAX_UNITS = 2000;
// The reading before the last one: a normal cycle is about 30 days, so a gap beyond 120 is
// almost certainly a typing mistake.
const MAX_READING_GAP_DAYS = 120;

export type ManualInput = {
  disco: string;
  tariffCode: string; // "" when typed in, as printed when read from a bill photo
  loadKw: number;
  lastReading: number;
  lastDate: string; // YYYY-MM-DD
  previousDate: string | null; // YYYY-MM-DD, the reading before the last one, if known
  todayReading: number;
  todayDate: string; // YYYY-MM-DD, the user's own today when the form was sent
  bills: number[]; // units in the last 6 to 12 bills, oldest first
};

export type RawForm = {
  disco: string;
  tariff?: string; // only from a bill photo
  load: string;
  last: string;
  lastDate: string;
  prevDate?: string; // optional: the reading before the last one
  now: string;
  bills: string[];
};

export type FieldKey = "load" | "last" | "lastDate" | "prevDate" | "now" | "bills" | "today";
export type Errors = Partial<Record<FieldKey, string>>;

// Bills print readings with commas, such as 18,452. Spaces and commas are ignored.
function clean(text: string): string {
  return text.replace(/[\s,]/g, "");
}

function wholeNumber(text: string): number | null {
  const value = clean(text);
  return /^\d+$/.test(value) ? Number(value) : null;
}

// Smart (AMI) meters print readings with decimals, such as 2818.95 (real IESCO bills,
// 2026-12-19), so meter readings take up to 2 decimals. Bill units stay whole numbers.
function meterReading(text: string): number | null {
  const value = clean(text);
  return /^\d+(\.\d{1,2})?$/.test(value) ? Number(value) : null;
}

function isIsoDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  try {
    daysBetween(text, text);
    return true;
  } catch {
    return false;
  }
}

export function validate(raw: RawForm, todayDate: string): { input?: ManualInput; errors: Errors } {
  const errors: Errors = {};

  if (!isIsoDate(todayDate)) errors.today = "We could not tell today's date. Please try again.";

  // Sanctioned load, in kW.
  const loadText = clean(raw.load);
  let loadKw = NaN;
  if (loadText === "") {
    errors.load = "Enter the sanctioned load from your bill, in kW.";
  } else if (!/^\d+(\.\d+)?$/.test(loadText) || Number(loadText) <= 0) {
    errors.load = "Enter a load above 0, such as 2.";
  } else {
    loadKw = Number(loadText);
    // TARIFF.md T1 and T4: 5 kW and above is Time of Use and never protected.
    if (eligibility({ tariffCode: "", sanctionedLoadKw: loadKw }) === "tou") {
      errors.load = `Connections of ${TARIFF.touLoadThresholdKw} kW and above are billed on Time of Use, so the 200-unit rule does not apply.`;
    }
  }

  // Reading on the last bill.
  const lastReading = meterReading(raw.last);
  if (raw.last.trim() === "") errors.last = "Enter the reading printed on your last bill.";
  else if (lastReading === null)
    errors.last = "Enter the reading as a number, such as 18452 or 2818.95.";

  // Date of that reading.
  if (raw.lastDate === "") {
    errors.lastDate = "Enter the reading date from your last bill.";
  } else if (!isIsoDate(raw.lastDate)) {
    errors.lastDate = "Enter a real date.";
  } else if (!errors.today) {
    const age = daysBetween(raw.lastDate, todayDate);
    if (age < 0) errors.lastDate = "That date is in the future.";
    else if (age === 0)
      errors.lastDate =
        "Your last bill was read today. Come back tomorrow, so there is at least a day of use to go on.";
    else if (age > MAX_READING_AGE_DAYS)
      errors.lastDate = `That reading is more than ${MAX_READING_AGE_DAYS} days old. Use the date on your latest bill.`;
  }

  // The reading before the last one, optional. TARIFF.md T6 flags a gap above 30 days
  // between the two readings, and bills such as IESCO's do not print this date, so it is
  // typed from the bill before. Left empty, nothing changes.
  const prevText = (raw.prevDate ?? "").trim();
  let previousDate: string | null = null;
  if (prevText !== "") {
    if (!isIsoDate(prevText)) {
      errors.prevDate = "Enter a real date, or leave it empty.";
    } else if (isIsoDate(raw.lastDate)) {
      const gap = daysBetween(prevText, raw.lastDate);
      if (gap <= 0) errors.prevDate = "This date must be before the date of your last reading.";
      else if (gap > MAX_READING_GAP_DAYS)
        errors.prevDate = `That is more than ${MAX_READING_GAP_DAYS} days before your last reading. Check the date, or leave it empty.`;
      else previousDate = prevText;
    }
  }

  // Today's meter reading.
  const todayReading = meterReading(raw.now);
  if (raw.now.trim() === "") errors.now = "Enter the number on your meter today.";
  else if (todayReading === null)
    errors.now = "Enter the reading as a number, such as 18646 or 2818.95.";
  else if (lastReading !== null && todayReading < lastReading)
    errors.now = "Today's reading cannot be lower than the reading on your last bill.";
  else if (lastReading !== null && todayReading - lastReading > MAX_UNITS)
    errors.now = `That is over ${MAX_UNITS.toLocaleString("en-US")} units since your last bill. Check both readings.`;

  // Units in each of the last 6 bills (up to 12 from a bill photo).
  const bills = raw.bills.map(wholeNumber);
  if (
    raw.bills.length < BILL_COUNT ||
    raw.bills.length > MAX_BILLS ||
    raw.bills.some((b) => b.trim() === "")
  )
    errors.bills = `Enter the units from each of your last ${BILL_COUNT} bills.`;
  else if (bills.some((b) => b === null || b > MAX_UNITS))
    errors.bills = "Units must be whole numbers, such as 181.";

  if (Object.keys(errors).length > 0) return { errors };

  return {
    errors,
    input: {
      disco: raw.disco.trim().slice(0, 20),
      tariffCode: (raw.tariff ?? "").trim().slice(0, 20),
      loadKw,
      lastReading: lastReading as number,
      lastDate: raw.lastDate,
      previousDate,
      todayReading: todayReading as number,
      todayDate,
      bills: bills as number[],
    },
  };
}

// The result URL, for example
// /result?disco=IESCO&load=2&last=18452&lastDate=2026-11-12&now=18646&today=2026-12-07&bills=199,197,193,188,171,181
export function toQuery(input: ManualInput): string {
  const params = new URLSearchParams({
    disco: input.disco,
    load: String(input.loadKw),
    last: String(input.lastReading),
    lastDate: input.lastDate,
    now: String(input.todayReading),
    today: input.todayDate,
    bills: input.bills.join(","),
  });
  if (input.tariffCode) params.set("tariff", input.tariffCode);
  if (input.previousDate) params.set("prev", input.previousDate);
  return params.toString();
}

export type SearchParams = Record<string, string | string[] | undefined>;

export function first(params: SearchParams, key: string): string {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

// Raw form values from a URL, used to check a result URL and to refill the form.
export function rawFromQuery(params: SearchParams): RawForm & { today: string } {
  const billsText = first(params, "bills");
  return {
    disco: first(params, "disco"),
    tariff: first(params, "tariff"),
    load: first(params, "load"),
    last: first(params, "last"),
    lastDate: first(params, "lastDate"),
    prevDate: first(params, "prev"),
    now: first(params, "now"),
    bills: billsText === "" ? Array(BILL_COUNT).fill("") : billsText.split(","),
    today: first(params, "today"),
  };
}

export function fromQuery(params: SearchParams): { input?: ManualInput; errors: Errors } {
  const raw = rawFromQuery(params);
  return validate(raw, raw.today);
}
