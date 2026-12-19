"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import BottomSheet from "@/components/BottomSheet";
import Field from "@/components/Field";
import MeterRegister from "@/components/MeterRegister";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";
import { dayMonth, localTodayIso, readingNumber, wholeNumber } from "@/components/format";
import { shrinkPhoto } from "@/components/shrinkPhoto";
import { toQuery, validate, type ManualInput } from "../manual/input";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // /api/read-meter takes photos up to 4 MB
const BUSY = "Meter reading is busy right now. Please try again in a minute, or type the reading.";
const TOO_MANY =
  "Too many photo reads from this connection. Please wait a few minutes, or type the reading.";
const PRIVACY =
  "Your photo is sent once to Google Gemini to read the values. This app does not store it.";
// Frame 11 help text, for typing or fixing the number.
const HINT = "Type the black digits only. Ignore the red digit after the decimal, if your meter has one.";

// "start": snap or type. "reading": the photo is with /api/read-meter. "found": frame 9 with
// "We read" and Fix. "typed": the reading typed in by hand (frame 9's "Type it instead").
type Mode = "start" | "reading" | "found" | "typed";

type MeterReply = { reading?: number; problems: string[]; complete: boolean } | { error: string };

function shownReading(value: number): string {
  return Number.isInteger(value)
    ? wholeNumber(value)
    : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

// Figma frame 9, "Today's meter reading". A meter photo is read by /api/read-meter (build
// step 7), and the number is always shown for the user to confirm or fix. Typing the
// number is the fallback, and it is the only path where a phone cannot take a photo.
export default function MeterForm({
  input,
  backHref,
  keepDate = false,
  fromSample = false,
}: {
  input: ManualInput;
  backHref: string;
  keepDate?: boolean; // a sample household: keep its own "today" instead of the real date
  fromSample?: boolean; // a sample's result is never saved on the phone (app/savedBill.ts)
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("start");
  const [reading, setReading] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fixing, setFixing] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const fixLink = useRef<HTMLButtonElement>(null);

  const typed = Number(reading.replace(/[\s,]/g, ""));
  const valid = reading.trim() !== "" && Number.isFinite(typed);
  // Five wheels as on frame 9, whole units only (the red digit after the decimal is not counted).
  const register = valid ? String(Math.floor(typed)).padStart(5, "0").slice(-5) : "-----";
  const usedSince = valid && typed >= input.lastReading ? Math.round(typed - input.lastReading) : null;
  // Today's reading can only be higher than the last bill's, so the field says so up front.
  const higherThan = `Higher than ${readingNumber(input.lastReading)}, your last bill's reading.`;
  const lastBillLine = (
    <>
      Your last bill was read at {wholeNumber(input.lastReading)} on {dayMonth(input.lastDate)}
      {usedSince === null ? "." : `, so you have used ${usedSince} units since.`}
    </>
  );

  function pickPhoto() {
    if (picker.current) picker.current.value = "";
    picker.current?.click();
  }

  function typeInstead() {
    setMode("typed");
    setReading("");
    setNotice(null);
    requestAnimationFrame(() => document.getElementById("reading")?.focus());
  }

  async function readPhoto(file: File) {
    setMode("reading");
    setNotice(null);
    try {
      const upload = await shrinkPhoto(file);
      if (upload.size > MAX_UPLOAD_BYTES) {
        setNotice("This photo is too large. Please use one under 4 MB.");
        setMode("start");
        return;
      }
      const body = new FormData();
      body.append("photo", upload, "meter.jpg");
      const response = await fetch("/api/read-meter", {
        method: "POST",
        body,
        signal: AbortSignal.timeout(60_000),
      });
      // The Vercel firewall limits photo reads per connection, and its 429 may not be JSON.
      if (response.status === 429) {
        setNotice(TOO_MANY);
        setMode("start");
        return;
      }
      const data = (await response.json().catch(() => null)) as MeterReply | null;
      if (!response.ok || !data || "error" in data) {
        setNotice((data && "error" in data && data.error) || BUSY);
        setMode("start");
        return;
      }
      if (!data.complete || data.reading === undefined) {
        setNotice(data.problems[0] ?? "No reading was found. Try a closer photo, or type the reading.");
        setMode("start");
        return;
      }
      // Readings carry at most 2 decimals, as on smart-meter bills (app/manual/input.ts).
      setReading(String(Math.round(data.reading * 100) / 100));
      // A low confidence keeps the number but asks the user to check it.
      setNotice(data.problems[0] ?? null);
      setMode("found");
    } catch {
      setNotice(BUSY);
      setMode("start");
    }
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const { input: updated, errors } = validate(
      {
        disco: input.disco,
        tariff: input.tariffCode,
        load: String(input.loadKw),
        last: String(input.lastReading),
        lastDate: input.lastDate,
        // TESTS.md G: keep the reading before the last one, so the late-reading flag survives.
        prevDate: input.previousDate ?? "",
        now: reading,
        bills: input.bills.map(String),
      },
      keepDate ? input.todayDate : localTodayIso(),
    );
    if (!updated) {
      const message = errors.now ?? errors.lastDate ?? errors.today ?? Object.values(errors)[0] ?? null;
      if (mode === "typed") {
        setError(message);
        document.getElementById("reading")?.focus();
      } else {
        setNotice(message);
      }
      return;
    }
    router.push(`/result?${toQuery(updated)}${fromSample ? "&from=sample" : ""}`);
  }

  const panel = (
    <div className="mt-6 flex flex-col items-center rounded-[12px] bg-ink px-4 py-8">
      {/* Frame 9: a dashed yellow frame marks the numbers once they are found. */}
      <div
        className={`rounded-[16px] p-2 ${mode === "found" ? "border-2 border-dashed border-yellow" : "border-2 border-transparent"}`}
      >
        <MeterRegister
          value={register}
          label={valid ? `Meter reading ${Math.floor(typed)}` : "No reading yet"}
        />
      </div>
      {mode === "found" && <p className="mt-3 text-[15px] text-rule">Numbers found</p>}
      {mode === "reading" && (
        <p role="status" className="mt-3 text-[15px] text-rule">
          Reading your meter. This can take up to 30 seconds.
        </p>
      )}
    </div>
  );

  return (
    <main className="flex flex-1 flex-col pb-8">
      <input
        ref={picker}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label="Photo of your meter"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void readPhoto(file);
        }}
      />
      <h1 className="mt-6 text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">
        Today&apos;s meter reading
      </h1>
      <p className="mt-2 text-[16px] leading-[1.45] text-soft">
        {mode === "typed" ? HINT : "Hold the phone steady with the numbers inside the frame."}
        {/* The owner's wording (2026-12-19): the key is on Gemini's free tier. */}
        {mode !== "typed" && " " + PRIVACY}
      </p>
      {keepDate && (
        <p className="mt-2 text-[15px] leading-[1.45] text-soft">
          Sample household: today is taken as {dayMonth(input.todayDate)}.
        </p>
      )}

      {panel}

      {mode === "typed" ? (
        <form noValidate onSubmit={submit} className="mt-6 flex flex-1 flex-col">
          <Field
            id="reading"
            label="Today's meter reading"
            inputMode="decimal"
            autoComplete="off"
            value={reading}
            error={error ?? undefined}
            hint={higherThan}
            onChange={(event) => {
              setReading(event.target.value);
              setError(null);
            }}
          />
          <p aria-live="polite" className="mt-3 text-[16px] leading-[1.45] text-soft">
            {lastBillLine}
          </p>
          <div className="mt-auto flex flex-col gap-[10px] pt-10">
            <button type="submit" className={buttonPrimary}>
              Use this reading
            </button>
            <Link href={backHref} className={buttonSecondary}>
              Back
            </Link>
          </div>
        </form>
      ) : (
        <div className="mt-6 flex flex-1 flex-col">
          {mode === "found" && (
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-[20px] font-semibold">We read {valid ? shownReading(typed) : "-"}</p>
              <button
                ref={fixLink}
                type="button"
                onClick={() => setFixing(true)}
                className="text-[17px] font-semibold underline underline-offset-4"
              >
                Fix
              </button>
            </div>
          )}
          <p aria-live="polite" className="mt-2 text-[16px] leading-[1.45] text-soft">
            {lastBillLine}
          </p>
          {notice && (
            <p
              role="alert"
              className={`mt-3 text-[15px] leading-[1.45] ${mode === "found" ? "text-yellow-text" : "text-red-text"}`}
            >
              {notice}
            </p>
          )}
          {mode !== "reading" && (
            <div className="mt-auto flex flex-col gap-[10px] pt-10">
              {mode === "found" ? (
                <button type="button" onClick={() => submit()} className={buttonPrimary}>
                  Use this reading
                </button>
              ) : (
                <button type="button" onClick={pickPhoto} className={buttonPrimary}>
                  {notice ? "Retake photo" : "Snap my meter"}
                </button>
              )}
              <button type="button" onClick={typeInstead} className={buttonSecondary}>
                Type it instead
              </button>
              {/* Frame 9 shows two buttons once the numbers are found. Before that, Back
                  leads to the same result as the browser's back. */}
              {mode !== "found" && (
                <Link href={backHref} className={buttonSecondary}>
                  Back
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {fixing && (
        <BottomSheet
          title="Fix today's reading"
          label="Today's meter reading"
          hint={`${higherThan} ${HINT}`}
          inputMode="decimal"
          initial={reading}
          onSave={(value) => {
            setReading(value.trim());
            setNotice(null);
            setFixing(false);
            requestAnimationFrame(() => fixLink.current?.focus());
          }}
          onCancel={() => {
            setFixing(false);
            requestAnimationFrame(() => fixLink.current?.focus());
          }}
        />
      )}
    </main>
  );
}
