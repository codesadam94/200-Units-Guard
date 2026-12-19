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

// Units billed are whole numbers of 0 or more.
function toWholeNumber(value: unknown): number | undefined {
  const n = toNumber(value);
  return n !== undefined && Number.isInteger(n) && n >= 0 ? n : undefined;
}

// Meter readings are 0 or more, and smart (AMI) meters print decimals such as 2818.95.
function toReading(value: unknown): number | undefined {
  const n = toNumber(value);
  return n !== undefined && n >= 0 ? n : undefined;
}

// Readings minus readings can carry float noise (2818.95 - 2744 = 74.95000000000027).
function twoDecimals(n: number): number {
  return Math.round(n * 100) / 100;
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

const MONTH_NAMES = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

// Bills print month labels as "Nov25", and models return "NOV 25", "Nov-25" or
// "November 2025". Each becomes the app's label "NOV 25" plus a running month count, so
// consecutive months differ by exactly 1. Anything else gives undefined.
function toMonth(text: string): { label: string; count: number } | undefined {
  const match = /^([A-Za-z]{3})[A-Za-z]*[\s\-'.]*(\d{4}|\d{2})$/.exec(text.trim());
  const name = match?.[1].toUpperCase() ?? "";
  const index = MONTH_NAMES.indexOf(name);
  if (!match || index < 0) return undefined;
  const year = match[2].slice(-2);
  return { label: `${name} ${year}`, count: Number(year) * 12 + index };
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

  // IESCO bills print no previous reading date, so a missing one is normal and not reported.
  // One that is given but is not a real date is reported. Without it the late-reading flag
  // (TARIFF.md T6) is simply not shown.
  const previousDate = toIsoDate(read.previous_reading_date);
  if (previousDate !== undefined) bill.previous_reading_date = previousDate;
  else if (toText(read.previous_reading_date) !== undefined) {
    problems.push("The previous reading date could not be read.");
  }

  // The printed bill month, e.g. "NOV 26". Optional: the screens fall back to the month of
  // the reading date.
  const billMonth = toText(read.bill_month);
  const month = billMonth === undefined ? undefined : toMonth(billMonth);
  if (month !== undefined) bill.bill_month = month.label;

  // The late-reading flag (TARIFF.md T6) needs the previous reading before the present one.
  if (readingDate !== undefined && previousDate !== undefined) {
    if (daysBetween(previousDate, readingDate) < 0) {
      problems.push(
        `The previous reading date (${previousDate}) is after the present reading date (${readingDate}).`,
      );
    }
  }

  const present = toReading(read.present_reading);
  if (present !== undefined) bill.present_reading = present;
  else problems.push("The present reading was not found.");

  const previous = toReading(read.previous_reading);
  if (previous !== undefined) bill.previous_reading = previous;
  else problems.push("The previous reading was not found.");

  const units = toWholeNumber(read.units_this_bill);
  if (units !== undefined) bill.units_this_bill = units;
  else problems.push("The units for this bill were not found.");

  // The units on a bill are the present reading minus the previous reading. Decimal readings
  // are billed in whole units (2818.95 - 2744 = 74.95 is billed as 75), so a gap of up to 1
  // unit is accepted.
  if (present !== undefined && previous !== undefined) {
    const difference = twoDecimals(present - previous);
    if (present < previous) {
      problems.push(
        `The present reading (${present}) is lower than the previous reading (${previous}).`,
      );
    } else if (units !== undefined && Math.abs(units - difference) > 1) {
      problems.push(
        `Units this bill (${units}) do not match the readings, which give ${difference}.`,
      );
    }
  }

  const load = toNumber(read.sanctioned_load_kw);
  if (load !== undefined && load > 0) bill.sanctioned_load_kw = load;
  else problems.push("The sanctioned load was not found.");

  // History is newest first. Months the model saw but could not read come back with no
  // units, and are listed so the user can add them. protectedStatus (TARIFF.md T1) reads
  // history by position, so the months must run back one at a time. A wrong order or a
  // skipped month is reported, never reordered or filled in.
  const unclearMonths: string[] = [];
  const history: HistoryMonth[] = [];
  const monthNumbers: number[] = [];
  let unreadableLabels = 0;
  const entries = Array.isArray(read.history) ? read.history.slice(0, MAX_HISTORY_MONTHS) : [];
  for (const entry of entries) {
    const fields = typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : {};
    const label = toText(fields.month);
    const parsed = label === undefined ? undefined : toMonth(label);
    if (parsed === undefined) {
      unreadableLabels += 1;
      continue;
    }
    monthNumbers.push(parsed.count);
    const monthUnits = toWholeNumber(fields.units);
    if (monthUnits === undefined) unclearMonths.push(parsed.label);
    else history.push({ month: parsed.label, units: monthUnits });
  }
  // Bills print the table oldest first, and models sometimes return it that way. Months that
  // go up by exactly one each time are unambiguous, so they are turned newest first.
  const ascending =
    monthNumbers.length > 1 && monthNumbers.every((n, i) => i === 0 || n === monthNumbers[i - 1] + 1);
  if (ascending) {
    history.reverse();
    monthNumbers.reverse();
    unclearMonths.reverse();
  }
  if (Array.isArray(read.history)) bill.history = history;

  if (monthNumbers.length === 0) {
    problems.push("The units history was not found.");
  } else {
    if (unreadableLabels > 0) {
      const months = unreadableLabels === 1 ? "1 history month" : `${unreadableLabels} history months`;
      problems.push(`${months} could not be read from the photo.`);
    }
    if (monthNumbers.some((n, i) => i > 0 && n !== monthNumbers[i - 1] - 1)) {
      problems.push("The history months are not in order, newest first. Please check them.");
    }
    if (unclearMonths.length > 0) {
      const verb = unclearMonths.length === 1 ? "is" : "are";
      problems.push(
        `${listMonths(unclearMonths)} ${verb} unclear on the photo. Add the units so the forecast uses a full year.`,
      );
    }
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

// Reading the photo with Gemini (SPEC.md 6). Server only: the route calls this with the key
// from process.env, so the key never reaches the browser. The photo is sent once and is
// neither stored nor logged.

// Models tried in order. Measured on 2026-12-19 (free tier): on a redacted real IESCO bill,
// gemini-3.1-flash-lite took 3.0 s and gemini-3.5-flash-lite 3.2 s, both reading every value
// right, while gemini-3.8-flash took 75 to 95 s in Google's high-demand queue. Later that
// evening gemini-3.5-flash-lite stalled past 20 s on most meter photos while
// gemini-3.1-flash-lite answered in 2 to 10 s, so 3.1 goes first. The second model is tried
// once when the first is busy, rate limited or too slow.
export const GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";
// Each model gets this long before the next one is tried. A normal read takes about 3 s.
export const ATTEMPT_TIMEOUT_MS = 8_000;

// One Gemini attempt, for the route's log: never the photo or the key.
export type AttemptReport = { model: string; status: number | "timeout" | "network"; ms: number };

export function attemptFailure(error: unknown): "timeout" | "network" {
  const name = error instanceof Error ? error.name : "";
  return name === "TimeoutError" || name === "AbortError" ? "timeout" : "network";
}
// Statuses where another model may succeed: rate limited, or busy or failing at Google.
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

export const EXTRACTION_PROMPT = [
  "This is a photo of a Pakistani electricity bill.",
  "Read these values exactly as printed. Do not guess.",
  "disco: the company name, such as IESCO, LESCO, FESCO, GEPCO or K-Electric.",
  'tariff_code: the tariff as printed, such as "A-1(a)" or "A-1(b)".',
  'bill_month: the bill month as printed, written as "NOV 26".',
  "reading_date: the present meter reading date, as YYYY-MM-DD.",
  "previous_reading_date: the previous meter reading date, as YYYY-MM-DD, only if the bill prints one.",
  "present_reading and previous_reading: the meter readings exactly as printed, including any decimals, without commas.",
  "units_this_bill: the units billed this month.",
  'history: the monthly units table as printed, newest month first, up to 12 months, each as { month: "OCT 26", units }. It usually lists the months before this bill.',
  "sanctioned_load_kw: the sanctioned load in kW.",
  "confidence: from 0 to 1, how sure you are that every value is right.",
  "Use null for any value that is missing or unclear on the photo, including a history month whose units cannot be read.",
].join("\n");

// Gemini response schema (OpenAPI subset, as in the Gemini structured output docs).
export const EXTRACTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    disco: { type: "STRING", nullable: true },
    tariff_code: { type: "STRING", nullable: true },
    reading_date: { type: "STRING", nullable: true },
    bill_month: { type: "STRING", nullable: true },
    previous_reading_date: { type: "STRING", nullable: true },
    // NUMBER, not INTEGER: smart meters print 2818.95, and INTEGER made models round or cut it.
    present_reading: { type: "NUMBER", nullable: true },
    previous_reading: { type: "NUMBER", nullable: true },
    units_this_bill: { type: "INTEGER", nullable: true },
    history: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          month: { type: "STRING" },
          units: { type: "INTEGER", nullable: true },
        },
        required: ["month", "units"],
      },
    },
    sanctioned_load_kw: { type: "NUMBER", nullable: true },
    confidence: { type: "NUMBER" },
  },
  required: [
    "disco",
    "tariff_code",
    "reading_date",
    "previous_reading_date",
    "present_reading",
    "previous_reading",
    "units_this_bill",
    "history",
    "sanctioned_load_kw",
    "confidence",
    "bill_month",
  ],
};

export type ReadErrorCode = "upstream" | "unreadable";

// "upstream": Gemini could not be reached or refused the request.
// "unreadable": Gemini answered, but not with bill values.
export class ReadError extends Error {
  code: ReadErrorCode;
  constructor(code: ReadErrorCode, message: string) {
    super(message);
    this.name = "ReadError";
    this.code = code;
  }
}

export async function readBill(input: {
  image: Uint8Array;
  mimeType: string;
  apiKey: string;
  models?: string[];
  attemptTimeoutMs?: number;
  fetchFn?: typeof fetch;
  onAttempt?: (attempt: AttemptReport) => void;
}): Promise<Extraction> {
  const fetchFn = input.fetchFn ?? fetch;
  const models = input.models ?? GEMINI_MODELS;
  const body = {
    contents: [
      {
        parts: [
          { text: EXTRACTION_PROMPT },
          {
            inline_data: {
              mime_type: input.mimeType,
              data: Buffer.from(input.image).toString("base64"),
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: EXTRACTION_SCHEMA,
      temperature: 0,
      // Reading printed values needs little reasoning, and less thinking answers faster.
      thinkingConfig: { thinkingLevel: "low" },
    },
  };

  // Try each model in turn. Move on only when another model could help: no answer in time,
  // a network failure, or a busy or rate-limited model. A bad request (for example an
  // invalid key) fails at once.
  let response: Response | undefined;
  let failure = "Gemini could not be reached.";
  for (const model of models) {
    const started = Date.now();
    try {
      response = await fetchFn(`${GEMINI_URL}/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": input.apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(input.attemptTimeoutMs ?? ATTEMPT_TIMEOUT_MS),
      });
    } catch (error) {
      input.onAttempt?.({ model, status: attemptFailure(error), ms: Date.now() - started });
      response = undefined;
      failure = "Gemini could not be reached in time.";
      continue;
    }
    input.onAttempt?.({ model, status: response.status, ms: Date.now() - started });
    if (response.ok) break;
    failure = `Gemini returned status ${response.status}.`;
    if (!RETRYABLE_STATUSES.has(response.status)) break;
  }
  if (response === undefined || !response.ok) {
    throw new ReadError("upstream", failure);
  }

  let text = "";
  try {
    const reply = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    text = (reply.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    return checkExtraction(JSON.parse(text));
  } catch {
    throw new ReadError("unreadable", "Gemini did not return bill values.");
  }
}
