// Unit tests for lib/meter.ts: reading today's meter from a photo (Figma frame 9).
// Gemini is replaced by a fake fetch, so no key and no network are needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { METER_PROMPT, checkMeterReading, readMeter } from "./meter.ts";
import { ReadError } from "./extract.ts";

// What the model returns for a clear photo of frame 9's meter (18,646 kWh).
const CLEAR = { is_meter: true, reading: 18646, unit: "kWh", confidence: 0.95 };

test("a clear kWh reading is complete with no problems", () => {
  assert.deepEqual(checkMeterReading(structuredClone(CLEAR)), {
    reading: 18646,
    confidence: 0.95,
    problems: [],
    complete: true,
  });
});

// Smart (AMI) meters show decimals, as on the real IESCO bills (2818.95).
test("a decimal reading from a smart meter is kept", () => {
  const result = checkMeterReading({ ...CLEAR, reading: 2818.95 });
  assert.equal(result.reading, 2818.95);
  assert.equal(result.complete, true);
});

test("a reading given as text with a thousands comma is cleaned", () => {
  assert.equal(checkMeterReading({ ...CLEAR, reading: "18,646" }).reading, 18646);
});

test("a photo that is not a meter is reported", () => {
  const result = checkMeterReading({ is_meter: false, reading: null, unit: null, confidence: 0.9 });
  assert.equal(result.complete, false);
  assert.equal(result.reading, undefined);
  assert.ok(result.problems.some((p) => p.includes("does not show")), result.problems.join(" | "));
});

// Digital meters cycle through screens. Only the kWh total is the reading on the bill.
test("a meter showing MDI instead of kWh is reported and its number not used", () => {
  const result = checkMeterReading({ ...CLEAR, reading: 3.4, unit: "MDI" });
  assert.equal(result.reading, undefined);
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("MDI")), result.problems.join(" | "));
});

test("kWh written in other ways still counts as kWh", () => {
  for (const unit of ["KWH", "kwh", "kWh total", null]) {
    assert.equal(checkMeterReading({ ...CLEAR, unit }).complete, true, String(unit));
  }
});

test("no reading found is reported", () => {
  const result = checkMeterReading({ ...CLEAR, reading: null });
  assert.equal(result.complete, false);
  assert.ok(result.problems.some((p) => p.includes("No reading")), result.problems.join(" | "));
});

test("a negative reading is not a reading", () => {
  assert.equal(checkMeterReading({ ...CLEAR, reading: -5 }).reading, undefined);
});

test("a low confidence reading asks the user to check it but is not blocked", () => {
  const result = checkMeterReading({ ...CLEAR, confidence: 0.4 });
  assert.equal(result.complete, true);
  assert.ok(result.problems.some((p) => p.includes("check")), result.problems.join(" | "));
});

test("something that is not an object is not a meter reading", () => {
  const result = checkMeterReading("not json");
  assert.equal(result.complete, false);
  assert.equal(result.problems.length, 1);
});

// readMeter sends one photo to Gemini with the same models and retry rule as readBill.
type Call = { url: string; init: RequestInit };

function fetchSequence(responses: (() => Response)[], calls: Call[]): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return responses[calls.length - 1]();
  }) as typeof fetch;
}

function geminiReply(text: string) {
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text }], role: "model" } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

const PHOTO = new Uint8Array([1, 2, 3]);

test("readMeter sends the photo, key, schema and low thinking to flash-lite", async () => {
  const calls: Call[] = [];
  const result = await readMeter({
    image: PHOTO,
    mimeType: "image/jpeg",
    apiKey: "test-key",
    fetchFn: fetchSequence([() => geminiReply(JSON.stringify(CLEAR))], calls),
  });
  assert.equal(result.reading, 18646);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/v1beta\/models\/gemini-3\.1-flash-lite:generateContent$/);
  assert.equal((calls[0].init.headers as Record<string, string>)["x-goog-api-key"], "test-key");
  const body = JSON.parse(String(calls[0].init.body));
  assert.deepEqual(
    body.contents[0].parts.find((p: { inline_data?: unknown }) => p.inline_data).inline_data,
    { mime_type: "image/jpeg", data: "AQID" },
  );
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  assert.equal(body.generationConfig.responseSchema.properties.reading.type, "NUMBER");
  assert.deepEqual(body.generationConfig.thinkingConfig, { thinkingLevel: "low" });
  // The meter's serial number is never asked for.
  assert.ok(!JSON.stringify(body.generationConfig.responseSchema).toLowerCase().includes("serial"));
});

test("readMeter retries a busy model on the second model", async () => {
  const calls: Call[] = [];
  const result = await readMeter({
    image: PHOTO,
    mimeType: "image/jpeg",
    apiKey: "test-key",
    fetchFn: fetchSequence(
      [() => new Response("busy", { status: 503 }), () => geminiReply(JSON.stringify(CLEAR))],
      calls,
    ),
  });
  assert.equal(calls.length, 2);
  assert.match(calls[1].url, /gemini-3\.5-flash-lite:/);
  assert.equal(result.complete, true);
});

test("readMeter does not retry a bad request and fails as upstream", async () => {
  const calls: Call[] = [];
  await assert.rejects(
    readMeter({
      image: PHOTO,
      mimeType: "image/jpeg",
      apiKey: "secret-key-123",
      fetchFn: fetchSequence([() => new Response("bad key", { status: 400 })], calls),
    }),
    (error: unknown) => {
      assert.ok(error instanceof ReadError);
      assert.equal(error.code, "upstream");
      assert.ok(!error.message.includes("secret-key-123"), "the key must never appear in errors");
      return true;
    },
  );
  assert.equal(calls.length, 1);
});

test("readMeter fails as unreadable when the reply is not JSON", async () => {
  await assert.rejects(
    readMeter({
      image: PHOTO,
      mimeType: "image/jpeg",
      apiKey: "test-key",
      fetchFn: fetchSequence([() => geminiReply("I cannot see a meter.")], []),
    }),
    (error: unknown) => error instanceof ReadError && error.code === "unreadable",
  );
});

// A generated drum meter showed "1864,6" with the red last wheel after a comma, meaning
// tenths, and was read as 18646 on 2026-12-19. The prompt now says what such a comma means.
test("the meter prompt explains a decimal comma or a marked last wheel", () => {
  assert.match(METER_PROMPT, /comma/i);
  assert.match(METER_PROMPT, /tenths/i);
});

test("readMeter reports each attempt's model, status and time", async () => {
  const attempts: { model: string; status: number | string; ms: number }[] = [];
  await readMeter({
    image: PHOTO,
    mimeType: "image/jpeg",
    apiKey: "test-key",
    onAttempt: (attempt) => attempts.push(attempt),
    fetchFn: fetchSequence(
      [() => new Response("busy", { status: 429 }), () => geminiReply(JSON.stringify(CLEAR))],
      [],
    ),
  });
  assert.deepEqual(
    attempts.map(({ model, status }) => ({ model, status })),
    [
      { model: "gemini-3.1-flash-lite", status: 429 },
      { model: "gemini-3.5-flash-lite", status: 200 },
    ],
  );
});
