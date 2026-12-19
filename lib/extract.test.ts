// Unit tests for lib/extract.ts: checking what the vision model read from a bill photo
// before the "Check what we read" screen shows it (SPEC.md 6).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ReadError, checkExtraction, readBill } from "./extract.ts";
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
  assert.match(calls[0].url, /\/v1beta\/models\/gemini-3\.8-flash:generateContent$/);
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
  ]) {
    assert.ok(body.generationConfig.responseSchema.required.includes(field), field);
  }
});

test("readBill uses a different model when one is given", async () => {
  const calls: Call[] = [];
  await readBill({
    image: PHOTO,
    mimeType: "image/png",
    apiKey: "test-key",
    model: "gemini-other",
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

// protectedStatus reads history by position, newest first, so the order must be right.
test("history in oldest-first order is reported, not reordered", () => {
  const history = structuredClone(CLEAN.history).reverse();
  const result = checkExtraction(withChanges({ history }));
  assert.equal(result.complete, false);
  assert.equal(result.bill.history?.[0].month, "DEC 25");
  assert.ok(result.problems.some((p) => p.includes("order")), result.problems.join(" | "));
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
  history[0].month = "Nov-26";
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
