// Unit tests for lib/extract.ts: checking what the vision model read from a bill photo
// before the "Check what we read" screen shows it (SPEC.md 6).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ATTEMPT_TIMEOUT_MS,
  GEMINI_MODELS,
  ReadError,
  checkExtraction,
  readBill,
} from "./extract.ts";
import { SAMPLES } from "./samples.ts";

// The close sample's bill, exactly as the model should return it for a clean photo.
const { id, title, description, today, ...CLEAN } = SAMPLES[0];
void [id, title, description, today];

function withChanges(changes: Record<string, unknown>) {
  return { ...structuredClone(CLEAN), ...changes };
}

test("a clean reading passes with no problems", () => {
  const result = checkExtraction(structuredClone(CLEAN));
  assert.equal(result.complete, true);
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.unclearMonths, []);
  assert.deepEqual(result.bill, CLEAN);
});

test("numbers read as text with thousands commas are cleaned", () => {
  const result = checkExtraction(
    withChanges({ present_reading: "18,452", previous_reading: "18,271", units_this_bill: "181" }),
  );
  assert.equal(result.bill.present_reading, 18452);
  assert.equal(result.bill.previous_reading, 18271);
  assert.equal(result.bill.units_this_bill, 181);
  assert.equal(result.complete, true);
});

test("a present reading below the previous one is a problem", () => {
  const result = checkExtraction(withChanges({ present_reading: 18000, units_this_bill: 0 }));
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("present reading")), result.problems.join(" | "));
});

test("units that do not match the readings are a problem", () => {
  const result = checkExtraction(withChanges({ units_this_bill: 118 }));
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("118")), result.problems.join(" | "));
});

test("a date that is not YYYY-MM-DD is dropped and reported", () => {
  const result = checkExtraction(withChanges({ reading_date: "12/11/2026" }));
  assert.equal(result.bill.reading_date, undefined);
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("reading date")), result.problems.join(" | "));
});

test("a missing sanctioned load is reported", () => {
  const result = checkExtraction(withChanges({ sanctioned_load_kw: null }));
  assert.equal(result.bill.sanctioned_load_kw, undefined);
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("sanctioned load")), result.problems.join(" | "));
});

test("a sanctioned load of 0 kW is reported", () => {
  const result = checkExtraction(withChanges({ sanctioned_load_kw: 0 }));
  assert.equal(result.complete, false);
});

// Frame 3: "11 of 12 found. September is unclear on the photo."
test("a history month the model could not read is listed as unclear", () => {
  const history = structuredClone(CLEAN.history) as { month: string; units: number | null }[];
  history[2].units = null;
  const result = checkExtraction(withChanges({ history }));
  assert.deepEqual(result.unclearMonths, ["SEP 26"]);
  assert.equal(result.bill.history?.length, 11);
  assert.ok(result.problems.some((p) => p.includes("SEP 26")), result.problems.join(" | "));
});

test("history longer than 12 months keeps the newest 12", () => {
  const history = [...CLEAN.history, { month: "NOV 25", units: 150 }];
  const result = checkExtraction(withChanges({ history }));
  assert.equal(result.bill.history?.length, 12);
  assert.equal(result.bill.history?.[11].month, "DEC 25");
});

test("something that is not an object is not a bill", () => {
  const result = checkExtraction("not a bill");
  assert.equal(result.complete, false);
  assert.deepEqual(result.bill, {});
  assert.equal(result.problems.length, 1);
});

test("a low confidence reading asks the user to check every value", () => {
  const result = checkExtraction(withChanges({ confidence: 0.4 }));
  assert.ok(result.problems.some((p) => p.includes("check each value")), result.problems.join(" | "));
});

test("a missing disco and tariff code are reported but numbers still pass", () => {
  const result = checkExtraction(withChanges({ disco: "", tariff_code: null }));
  assert.equal(result.bill.disco, undefined);
  assert.equal(result.bill.tariff_code, undefined);
  assert.equal(result.bill.present_reading, 18452);
  assert.equal(result.complete, false);
});

// readBill sends one photo to Gemini and checks the JSON it returns. These tests use a fake
// fetch, so they need no API key and no network.
type Call = { url: string; init: RequestInit };

function fakeFetch(response: Response, calls: Call[] = []): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return response;
  }) as typeof fetch;
}

function geminiReply(text: string, status = 200) {
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text }], role: "model" } }] }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

const PHOTO = new Uint8Array([1, 2, 3]);

test("readBill sends the photo, key and JSON schema to the Gemini model", async () => {
  const calls: Call[] = [];
  await readBill({
    image: PHOTO,
    mimeType: "image/jpeg",
    apiKey: "test-key",
    fetchFn: fakeFetch(geminiReply(JSON.stringify(CLEAN)), calls),
  });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/v1beta\/models\/gemini-3\.1-flash-lite:generateContent$/);
  const headers = calls[0].init.headers as Record<string, string>;
  assert.equal(headers["x-goog-api-key"], "test-key");
  const body = JSON.parse(String(calls[0].init.body));
  const parts = body.contents[0].parts;
  assert.ok(parts.some((p: { text?: string }) => typeof p.text === "string" && p.text.length > 0));
  assert.deepEqual(
    parts.find((p: { inline_data?: unknown }) => p.inline_data).inline_data,
    { mime_type: "image/jpeg", data: "AQID" },
  );
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  for (const field of [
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
  ]) {
    assert.ok(body.generationConfig.responseSchema.required.includes(field), field);
  }
  // Smart (AMI) meters print readings such as 2818.95, so readings are not whole numbers.
  const properties = body.generationConfig.responseSchema.properties;
  assert.equal(properties.present_reading.type, "NUMBER");
  assert.equal(properties.previous_reading.type, "NUMBER");
  assert.deepEqual(body.generationConfig.thinkingConfig, { thinkingLevel: "low" });
});

test("readBill uses a different model when one is given", async () => {
  const calls: Call[] = [];
  await readBill({
    image: PHOTO,
    mimeType: "image/png",
    apiKey: "test-key",
    models: ["gemini-other"],
    fetchFn: fakeFetch(geminiReply(JSON.stringify(CLEAN)), calls),
  });
  assert.match(calls[0].url, /\/models\/gemini-other:generateContent$/);
});

test("readBill returns the checked values from a clean reply", async () => {
  const result = await readBill({
    image: PHOTO,
    mimeType: "image/jpeg",
    apiKey: "test-key",
    fetchFn: fakeFetch(geminiReply(JSON.stringify(CLEAN))),
  });
  assert.equal(result.complete, true);
  assert.deepEqual(result.bill, CLEAN);
});

test("readBill fails as upstream when Gemini returns an error status", async () => {
  await assert.rejects(
    readBill({
      image: PHOTO,
      mimeType: "image/jpeg",
      apiKey: "secret-key-123",
      fetchFn: fakeFetch(new Response("quota exceeded", { status: 429 })),
    }),
    (error: unknown) => {
      assert.ok(error instanceof ReadError);
      assert.equal(error.code, "upstream");
      assert.ok(!error.message.includes("secret-key-123"), "the key must never appear in errors");
      return true;
    },
  );
});

test("readBill fails as unreadable when the reply is not JSON", async () => {
  await assert.rejects(
    readBill({
      image: PHOTO,
      mimeType: "image/jpeg",
      apiKey: "test-key",
      fetchFn: fakeFetch(geminiReply("Sorry, I cannot read this.")),
    }),
    (error: unknown) => error instanceof ReadError && error.code === "unreadable",
  );
});

test("readBill fails as unreadable when Gemini returns no candidates", async () => {
  await assert.rejects(
    readBill({
      image: PHOTO,
      mimeType: "image/jpeg",
      apiKey: "test-key",
      fetchFn: fakeFetch(new Response(JSON.stringify({ candidates: [] }), { status: 200 })),
    }),
    (error: unknown) => error instanceof ReadError && error.code === "unreadable",
  );
});

test("a previous reading date after the present one is a problem", () => {
  const result = checkExtraction(withChanges({ previous_reading_date: "2026-11-20" }));
  assert.equal(result.complete, false);
  assert.ok(
    result.problems.some((p) => p.includes("previous reading date")),
    result.problems.join(" | "),
  );
});

// protectedStatus reads history by position, newest first. IESCO bills print the table
// oldest first, and gemini-3.5-flash-lite returned real bill 2's history that way on
// 2026-12-19. A run of months going up by exactly one each time is unambiguous, so it is
// turned newest first. Any other order is reported, never guessed.
test("a consecutive oldest-first history is turned newest first", () => {
  const history = structuredClone(CLEAN.history).reverse();
  const result = checkExtraction(withChanges({ history }));
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.bill.history, CLEAN.history);
});

test("a history in mixed order is reported, not reordered", () => {
  const history = structuredClone(CLEAN.history);
  [history[1], history[2]] = [history[2], history[1]];
  const result = checkExtraction(withChanges({ history }));
  assert.equal(result.complete, false);
  assert.equal(result.bill.history?.[1].month, CLEAN.history[2].month);
  assert.ok(result.problems.some((p) => p.includes("order")), result.problems.join(" | "));
});

test("real bill 2 as flash-lite returned it, oldest first, passes newest first", () => {
  const oldestFirst = [...REAL_HISTORY_1].reverse();
  const result = checkExtraction({ ...structuredClone(REAL_BILL_1), history: oldestFirst });
  assert.deepEqual(result.problems, []);
  assert.equal(result.bill.history?.[0].month, "OCT 26");
});

test("a history that skips a month is reported", () => {
  const history = structuredClone(CLEAN.history);
  history.splice(3, 1); // drop AUG 26 entirely
  const result = checkExtraction(withChanges({ history }));
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("order")), result.problems.join(" | "));
});

test("a history month with a label that cannot be read is reported", () => {
  const history = structuredClone(CLEAN.history);
  history[0].month = "N/A";
  const result = checkExtraction(withChanges({ history }));
  assert.equal(result.complete, false);
  assert.equal(result.bill.history?.length, 11);
  assert.ok(
    result.problems.some((p) => p.includes("could not be read")),
    result.problems.join(" | "),
  );
});

test("an empty history is reported", () => {
  const result = checkExtraction(withChanges({ history: [] }));
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("history")), result.problems.join(" | "));
});

// Real IESCO bills (Nov 2026, redacted, read on 2026-12-19). Values only, no personal data.
// Bill 1 as gemini-3.8-flash returned it: whole-number readings, "OCT 26" labels, no
// previous reading date, and a history of the 12 months before the bill.
const REAL_HISTORY_1 = [
  ["OCT 26", 172], ["SEP 26", 158], ["AUG 26", 194], ["JUL 26", 188], ["JUN 26", 184],
  ["MAY 26", 96], ["APR 26", 110], ["MAR 26", 88], ["FEB 26", 57], ["JAN 26", 88],
  ["DEC 25", 65], ["NOV 25", 67],
].map(([month, units]) => ({ month: month as string, units: units as number }));

const REAL_BILL_1 = {
  disco: "IESCO",
  tariff_code: "A-1A(01)",
  bill_month: "NOV 26",
  reading_date: "2026-11-19",
  previous_reading_date: null,
  present_reading: 2818.95,
  previous_reading: 2744,
  units_this_bill: 75,
  history: REAL_HISTORY_1,
  sanctioned_load_kw: 1,
  confidence: 0.95,
};

test("real bill 1: decimal readings, no previous date and a prior-months history pass", () => {
  const result = checkExtraction(structuredClone(REAL_BILL_1));
  assert.deepEqual(result.problems, []);
  assert.equal(result.complete, true);
  assert.equal(result.bill.present_reading, 2818.95);
  assert.equal(result.bill.previous_reading_date, undefined);
  assert.equal(result.bill.bill_month, "NOV 26");
  assert.equal(result.bill.history?.length, 12);
});

// gemini-3.5-flash-lite returned the labels as printed ("Oct26") and cut 2818.95 to 2818.
test("real bill 1 as flash-lite read it: printed labels are normalised", () => {
  const history = REAL_HISTORY_1.map(({ month, units }) => ({
    month: month[0] + month.slice(1, 3).toLowerCase() + month.slice(4),
    units,
  }));
  assert.equal(history[0].month, "Oct26");
  const result = checkExtraction({ ...structuredClone(REAL_BILL_1), present_reading: 2818, history });
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.bill.history, REAL_HISTORY_1);
});

test("real bill 2: 3032.41 to 3133.99 billed as 102 units at 1.95 kW passes", () => {
  const result = checkExtraction({
    ...structuredClone(REAL_BILL_1),
    present_reading: 3133.99,
    previous_reading: 3032.41,
    units_this_bill: 102,
    sanctioned_load_kw: 1.95,
  });
  assert.deepEqual(result.problems, []);
  assert.equal(result.bill.sanctioned_load_kw, 1.95);
});

test("units more than 1 away from the readings are still a problem", () => {
  const result = checkExtraction({ ...structuredClone(REAL_BILL_1), units_this_bill: 77 });
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("77")), result.problems.join(" | "));
});

test("month labels such as Oct-26 and OCT 26 normalise to OCT 26", () => {
  const history = REAL_HISTORY_1.map(({ month, units }, i) => ({
    month: i % 2 === 0 ? month.replace(" ", "-") : month,
    units,
  }));
  const result = checkExtraction({ ...structuredClone(REAL_BILL_1), history });
  assert.deepEqual(result.bill.history, REAL_HISTORY_1);
});

test("a bill month that cannot be read is left out without blocking the bill", () => {
  const result = checkExtraction({ ...structuredClone(REAL_BILL_1), bill_month: "November" });
  assert.equal(result.bill.bill_month, undefined);
  assert.equal(result.complete, true);
});

test("a previous reading date that is given but not a real date is reported", () => {
  const result = checkExtraction({ ...structuredClone(REAL_BILL_1), previous_reading_date: "9/10/26" });
  assert.equal(result.bill.previous_reading_date, undefined);
  assert.ok(
    result.problems.some((p) => p.includes("previous reading date")),
    result.problems.join(" | "),
  );
});

// When Google says the model is busy (503) or rate limited (429), readBill tries the next
// model once. Errors that a retry cannot fix, such as a bad key (400), are not retried.
function fetchSequence(responses: (() => Response | Promise<Response>)[], calls: Call[]): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return responses[calls.length - 1]();
  }) as typeof fetch;
}

test("readBill retries a busy model on the second model", async () => {
  const calls: Call[] = [];
  const result = await readBill({
    image: PHOTO,
    mimeType: "image/jpeg",
    apiKey: "test-key",
    fetchFn: fetchSequence(
      [() => new Response("busy", { status: 503 }), () => geminiReply(JSON.stringify(REAL_BILL_1))],
      calls,
    ),
  });
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /gemini-3\.1-flash-lite:/);
  assert.match(calls[1].url, /gemini-3\.5-flash-lite:/);
  assert.equal(result.complete, true);
});

// On 2026-12-19 evening, gemini-3.5-flash-lite stalled past 20 s on most meter photos while
// gemini-3.1-flash-lite answered in 2 to 10 s, so 3.1 goes first and each model gets 8 s.
test("the faster gemini-3.1-flash-lite is tried first, with 8 s per attempt", () => {
  assert.deepEqual(GEMINI_MODELS, ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]);
  assert.equal(ATTEMPT_TIMEOUT_MS, 8_000);
});

test("readBill reports each attempt's model, status and time", async () => {
  const attempts: { model: string; status: number | string; ms: number }[] = [];
  await readBill({
    image: PHOTO,
    mimeType: "image/jpeg",
    apiKey: "test-key",
    onAttempt: (attempt) => attempts.push(attempt),
    fetchFn: fetchSequence(
      [() => new Response("busy", { status: 503 }), () => geminiReply(JSON.stringify(REAL_BILL_1))],
      [],
    ),
  });
  assert.deepEqual(
    attempts.map(({ model, status }) => ({ model, status })),
    [
      { model: "gemini-3.1-flash-lite", status: 503 },
      { model: "gemini-3.5-flash-lite", status: 200 },
    ],
  );
  assert.ok(attempts.every((a) => Number.isFinite(a.ms) && a.ms >= 0));
});

test("readBill reports a timed-out attempt as timeout", async () => {
  const attempts: { model: string; status: number | string; ms: number }[] = [];
  const calls: Call[] = [];
  const hang = () =>
    new Promise<Response>((_, reject) => {
      const signal = calls[calls.length - 1].init.signal as AbortSignal;
      signal.addEventListener("abort", () => reject(signal.reason));
    });
  await readBill({
    image: PHOTO,
    mimeType: "image/jpeg",
    apiKey: "test-key",
    attemptTimeoutMs: 20,
    onAttempt: (attempt) => attempts.push(attempt),
    fetchFn: fetchSequence([hang, () => geminiReply(JSON.stringify(REAL_BILL_1))], calls),
  });
  assert.equal(attempts[0].status, "timeout");
  assert.equal(attempts[1].status, 200);
});

test("readBill retries when the first model does not answer in time", async () => {
  const calls: Call[] = [];
  const hang = () =>
    new Promise<Response>((_, reject) => {
      const signal = calls[calls.length - 1].init.signal as AbortSignal;
      signal.addEventListener("abort", () => reject(signal.reason));
    });
  const result = await readBill({
    image: PHOTO,
    mimeType: "image/jpeg",
    apiKey: "test-key",
    attemptTimeoutMs: 20,
    fetchFn: fetchSequence([hang, () => geminiReply(JSON.stringify(REAL_BILL_1))], calls),
  });
  assert.equal(calls.length, 2);
  assert.equal(result.complete, true);
});

test("readBill does not retry a bad request such as an invalid key", async () => {
  const calls: Call[] = [];
  await assert.rejects(
    readBill({
      image: PHOTO,
      mimeType: "image/jpeg",
      apiKey: "test-key",
      fetchFn: fetchSequence([() => new Response("bad key", { status: 400 })], calls),
    }),
    (error: unknown) => error instanceof ReadError && error.code === "upstream",
  );
  assert.equal(calls.length, 1);
});

test("readBill gives up as upstream when both models are busy", async () => {
  const calls: Call[] = [];
  await assert.rejects(
    readBill({
      image: PHOTO,
      mimeType: "image/jpeg",
      apiKey: "test-key",
      fetchFn: fetchSequence(
        [() => new Response("busy", { status: 503 }), () => new Response("busy", { status: 429 })],
        calls,
      ),
    }),
    (error: unknown) => error instanceof ReadError && error.code === "upstream",
  );
  assert.equal(calls.length, 2);
});
