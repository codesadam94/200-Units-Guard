// Reads today's meter from a photo (SPEC.md 5, "Mid-month check"; Figma frame 9, "Today's
// meter reading"). The screen shows "We read 18,646" with a Fix link, so this returns one
// number and plain-language problems. The user always confirms or fixes it.
// Same models, timeouts and retry rule as the bill reader (lib/extract.ts). The photo is
// read once and is neither stored nor logged, and the meter's serial number is never asked
// for or returned.
import { ATTEMPT_TIMEOUT_MS, GEMINI_MODELS, ReadError, attemptFailure } from "./extract.ts";
import type { AttemptReport } from "./extract.ts";

export type MeterReading = {
  reading?: number; // kWh as shown on the meter, decimals kept
  confidence?: number; // 0 to 1
  problems: string[]; // plain-language notes for the meter screen
  complete: boolean; // true when there is a kWh reading to show
};

// Below this confidence the screen asks the user to check the number.
const LOW_CONFIDENCE = 0.6;

function toNumber(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string") {
    const cleaned = value.replace(/,/g, "").trim();
    const n = cleaned === "" ? NaN : Number(cleaned);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

export function checkMeterReading(raw: unknown): MeterReading {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { problems: ["We could not read this photo."], complete: false };
  }
  const read = raw as Record<string, unknown>;
  const result: MeterReading = { problems: [], complete: false };

  const confidence = toNumber(read.confidence);
  if (confidence !== undefined && confidence >= 0 && confidence <= 1) {
    result.confidence = confidence;
  }

  if (read.is_meter === false) {
    result.problems.push("This photo does not show an electricity meter.");
    return result;
  }

  // Digital meters cycle through screens such as MDI, kVArh, date and time. Only the kWh
  // total is the reading printed on the bill, so a number from another screen is not used.
  const unit = typeof read.unit === "string" ? read.unit.trim() : "";
  if (unit !== "" && !/kwh/i.test(unit)) {
    result.problems.push(
      `The meter is showing ${unit}, not kWh. Wait for the kWh screen and take the photo again.`,
    );
    return result;
  }

  const reading = toNumber(read.reading);
  if (reading === undefined || reading < 0) {
    result.problems.push("No reading was found. Keep the kWh numbers inside the frame and try again.");
    return result;
  }
  result.reading = reading;
  result.complete = true;

  // A low confidence does not block: the screen shows the number with its Fix link.
  if (confidence !== undefined && confidence < LOW_CONFIDENCE) {
    result.problems.push("The number may be misread. Please check it against your meter.");
  }
  return result;
}

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

export const METER_PROMPT = [
  "This is a photo of an electricity meter in Pakistan.",
  "reading: the total active energy in kWh, the number the meter reader writes on the bill.",
  "Digital meters cycle through screens such as kWh, kVArh, MDI, date and time. Read only the kWh total.",
  "unit: the unit shown next to the number, such as kWh or MDI, or null if none is shown.",
  "Older meters show rolling number wheels. Read every wheel from left to right.",
  "A decimal point or a comma before the last wheel or digit, or a last wheel set apart in a red frame after such a mark, means that digit is tenths: 1 8 6 4 , 6 is 1864.6.",
  "Keep a decimal point only where the meter shows one. Do not guess unclear digits: use null for the reading instead.",
  "is_meter: whether the photo shows an electricity meter display.",
  "confidence: from 0 to 1, how sure you are that the reading is right.",
].join("\n");

// Gemini response schema (OpenAPI subset, as in the Gemini structured output docs).
export const METER_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_meter: { type: "BOOLEAN" },
    reading: { type: "NUMBER", nullable: true },
    unit: { type: "STRING", nullable: true },
    confidence: { type: "NUMBER" },
  },
  required: ["is_meter", "reading", "unit", "confidence"],
};

export async function readMeter(input: {
  image: Uint8Array;
  mimeType: string;
  apiKey: string;
  models?: string[];
  attemptTimeoutMs?: number;
  fetchFn?: typeof fetch;
  onAttempt?: (attempt: AttemptReport) => void;
}): Promise<MeterReading> {
  const fetchFn = input.fetchFn ?? fetch;
  const body = {
    contents: [
      {
        parts: [
          { text: METER_PROMPT },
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
      responseSchema: METER_SCHEMA,
      temperature: 0,
      thinkingConfig: { thinkingLevel: "low" },
    },
  };

  // Try each model in turn, moving on only when another model could help: no answer in
  // time, a network failure, or a busy or rate-limited model.
  let response: Response | undefined;
  let failure = "Gemini could not be reached.";
  for (const model of input.models ?? GEMINI_MODELS) {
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

  try {
    const reply = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = (reply.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    return checkMeterReading(JSON.parse(text));
  } catch {
    throw new ReadError("unreadable", "Gemini did not return a meter reading.");
  }
}
