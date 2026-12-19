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

// Reading the photo with Gemini (SPEC.md 6). Server only: the route calls this with the key
// from process.env, so the key never reaches the browser. The photo is sent once and is
// neither stored nor logged.

// Current model for image understanding in the Gemini API docs, checked 2026-12-19.
export const GEMINI_MODEL = "gemini-3.8-flash";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";

export const EXTRACTION_PROMPT = [
  "This is a photo of a Pakistani electricity bill.",
  "Read these values exactly as printed. Do not guess.",
  "disco: the company name, such as IESCO, LESCO, FESCO, GEPCO or K-Electric.",
  'tariff_code: the tariff as printed, such as "A-1(a)" or "A-1(b)".',
  "reading_date and previous_reading_date: the present and previous meter reading dates, as YYYY-MM-DD.",
  "present_reading and previous_reading: the meter readings, as whole numbers without commas.",
  "units_this_bill: the units billed this month.",
  'history: the monthly units table, newest month first, up to 12 months, each as { month: "NOV 26", units }.',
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
    previous_reading_date: { type: "STRING", nullable: true },
    present_reading: { type: "INTEGER", nullable: true },
    previous_reading: { type: "INTEGER", nullable: true },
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
  model?: string;
  fetchFn?: typeof fetch;
  signal?: AbortSignal;
}): Promise<Extraction> {
  const fetchFn = input.fetchFn ?? fetch;
  const model = input.model ?? GEMINI_MODEL;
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
    },
  };

  let response: Response;
  try {
    response = await fetchFn(`${GEMINI_URL}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": input.apiKey },
      body: JSON.stringify(body),
      signal: input.signal,
    });
  } catch {
    throw new ReadError("upstream", "Gemini could not be reached.");
  }
  if (!response.ok) {
    throw new ReadError("upstream", `Gemini returned status ${response.status}.`);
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
