// Checks what the vision model read from a bill photo (SPEC.md 6) before the "Check what
// we read" screen shows it. Every value stays editable on that screen, so this file never
// guesses: a value that is missing, malformed or inconsistent is left out and reported in
// plain words, and the user fixes it with one tap.
import type { BillReading, HistoryMonth } from "./samples.ts";
import { daysBetween } from "./forecast.ts";

export type Extraction = {
  bill: Partial<BillReading>; // the values that passed the checks
  unclearMonths: string[]; // history months the model saw but could not read, e.g. "SEP 26"
  problems: string[]; // plain-language notes for the confirm screen
  complete: boolean; // true when every field is present and consistent
};

// Below this confidence the confirm screen asks the user to check every value.
const LOW_CONFIDENCE = 0.6;
// SPEC.md 6: bills print 12 months of history.
const MAX_HISTORY_MONTHS = 12;

function toNumber(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string") {
    const cleaned = value.replace(/,/g, "").trim();
    if (cleaned === "") return undefined;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

// Meter readings and units are whole numbers of 0 or more.
function toWholeNumber(value: unknown): number | undefined {
  const n = toNumber(value);
  return n !== undefined && Number.isInteger(n) && n >= 0 ? n : undefined;
}

function toText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

function toIsoDate(value: unknown): string | undefined {
  const text = toText(value);
  if (text === undefined) return undefined;
  try {
    daysBetween(text, text); // throws for anything that is not a real YYYY-MM-DD date
    return text;
  } catch {
    return undefined;
  }
}

function listMonths(months: string[]): string {
  return months.length === 1 ? months[0] : `${months.slice(0, -1).join(", ")} and ${months.at(-1)}`;
}

export function checkExtraction(raw: unknown): Extraction {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {
      bill: {},
      unclearMonths: [],
      problems: ["We could not read this photo as an electricity bill."],
      complete: false,
    };
  }
  const read = raw as Record<string, unknown>;
  const bill: Partial<BillReading> = {};
  const problems: string[] = [];

  const disco = toText(read.disco);
  if (disco !== undefined) bill.disco = disco.toUpperCase();
  else problems.push("The electricity company was not found.");

  const tariffCode = toText(read.tariff_code);
  if (tariffCode !== undefined) bill.tariff_code = tariffCode;
  else problems.push("The tariff code was not found.");

  const readingDate = toIsoDate(read.reading_date);
  if (readingDate !== undefined) bill.reading_date = readingDate;
  else problems.push("The present reading date was not found.");

  const previousDate = toIsoDate(read.previous_reading_date);
  if (previousDate !== undefined) bill.previous_reading_date = previousDate;
  else problems.push("The previous reading date was not found.");

  const present = toWholeNumber(read.present_reading);
  if (present !== undefined) bill.present_reading = present;
  else problems.push("The present reading was not found.");

  const previous = toWholeNumber(read.previous_reading);
  if (previous !== undefined) bill.previous_reading = previous;
  else problems.push("The previous reading was not found.");

  const units = toWholeNumber(read.units_this_bill);
  if (units !== undefined) bill.units_this_bill = units;
  else problems.push("The units for this bill were not found.");

  // The units on a bill are the present reading minus the previous reading.
  if (present !== undefined && previous !== undefined) {
    if (present < previous) {
      problems.push(
        `The present reading (${present}) is lower than the previous reading (${previous}).`,
      );
    } else if (units !== undefined && units !== present - previous) {
      problems.push(
        `Units this bill (${units}) do not match the readings, which give ${present - previous}.`,
      );
    }
  }

  const load = toNumber(read.sanctioned_load_kw);
  if (load !== undefined && load > 0) bill.sanctioned_load_kw = load;
  else problems.push("The sanctioned load was not found.");

  // History is newest first. Months the model saw but could not read come back with no
  // units, and are listed so the user can add them.
  const unclearMonths: string[] = [];
  if (Array.isArray(read.history)) {
    const history: HistoryMonth[] = [];
    for (const entry of read.history.slice(0, MAX_HISTORY_MONTHS)) {
      const month =
        typeof entry === "object" && entry !== null
          ? toText((entry as Record<string, unknown>).month)?.toUpperCase()
          : undefined;
      if (month === undefined || !/^[A-Z]{3} \d{2}$/.test(month)) continue;
      const monthUnits = toWholeNumber((entry as Record<string, unknown>).units);
      if (monthUnits === undefined) unclearMonths.push(month);
      else history.push({ month, units: monthUnits });
    }
    bill.history = history;
    if (unclearMonths.length > 0) {
      const verb = unclearMonths.length === 1 ? "is" : "are";
      problems.push(
        `${listMonths(unclearMonths)} ${verb} unclear on the photo. Add the units so the forecast uses a full year.`,
      );
    }
  } else {
    problems.push("The units history was not found.");
  }

  const confidence = toNumber(read.confidence);
  let lowConfidence = false;
  if (confidence !== undefined && confidence >= 0 && confidence <= 1) {
    bill.confidence = confidence;
    if (confidence < LOW_CONFIDENCE) {
      lowConfidence = true;
      problems.push("Some values may be misread. Please check each value.");
    }
  }

  // A low confidence alone does not block the bill: every value is present, the user only
  // has to look at them.
  const complete = problems.length === (lowConfidence ? 1 : 0);
  return { bill, unclearMonths, problems, complete };
}
