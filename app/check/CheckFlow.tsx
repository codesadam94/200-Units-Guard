"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import BottomSheet from "@/components/BottomSheet";
import FieldRow from "@/components/FieldRow";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";
import { dayMonthYear, localTodayIso, readingNumber, wholeNumber } from "@/components/format";
import { shrinkPhoto } from "@/components/shrinkPhoto";
import type { Extraction } from "@/lib/extract";
import { SAMPLE_BILLS, SAMPLE_SAVED_NOTE, type SampleBill } from "./sampleBills";
import { fromExtraction, monthTitle, resultQuery, type CheckValues } from "./values";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // /api/read takes photos up to 4 MB
const BUSY = "Photo reading is busy right now. Please try again in a minute, or type your bill in.";
const TOO_MANY =
  "Too many photo reads from this connection. Please wait a few minutes, or type your bill in.";

type Phase =
  | { kind: "pick" }
  | { kind: "reading"; photo: string }
  | { kind: "error"; message: string }
  // sample: read from a sample bill photo, so its result is never saved on the phone.
  | { kind: "check"; photo: string; values: CheckValues; notes: string[]; sample?: boolean };

type FieldKey =
  | "disco"
  | "tariff"
  | "load"
  | "previous"
  | "present"
  | "presentDate"
  | "previousDate"
  | "units"
  | "today";
type Editing = { field: FieldKey } | { month: number };

// Labels and help text for the Fix sheet. Frame 10 gives the load text, frame 11 the meter text.
const FIELDS: Record<
  FieldKey,
  { label: string; hint: string; inputMode?: "decimal" | "numeric"; type?: "date" }
> = {
  disco: { label: "Company", hint: "As printed at the top of your bill, such as IESCO or LESCO." },
  tariff: { label: "Tariff", hint: "Printed on your bill under Tariff, such as A-1(a)." },
  load: {
    label: "Sanctioned load (kW)",
    hint: "Printed on your bill as 'Sanctioned Load'. Most homes are between 1 and 4 kW.",
    inputMode: "decimal",
  },
  previous: { label: "Previous reading", hint: "The previous meter reading on your bill.", inputMode: "decimal" },
  present: { label: "Present reading", hint: "The present meter reading on your bill.", inputMode: "decimal" },
  presentDate: { label: "Reading date", hint: "The reading date printed on your bill.", type: "date" },
  // TESTS.md G: optional, for the late-reading flag. Real IESCO bills do not print it.
  previousDate: {
    label: "Previous reading date",
    hint: "Optional. The reading date on your previous bill. Many bills do not print it on this one.",
    type: "date",
  },
  units: { label: "Units this bill", hint: "The units billed this month.", inputMode: "numeric" },
  today: {
    label: "Today's meter reading",
    hint: "Type the black digits only. Ignore the red digit after the decimal, if your meter has one.",
    inputMode: "decimal",
  },
};

// Today's reading can only be higher than the bill's present reading, so the sheet says so.
function todayHint(present: string): string {
  const value = Number(present.replace(/[\s,]/g, ""));
  if (present.trim() === "" || !Number.isFinite(value)) return FIELDS.today.hint;
  return `Higher than ${readingNumber(value)}, the present reading on this bill. ${FIELDS.today.hint}`;
}

// Readings may carry decimals (smart meters), so they are shown as typed when not whole.
function shownNumber(value: string): string {
  const n = Number(value.replace(/[\s,]/g, ""));
  if (value.trim() === "" || !Number.isFinite(n)) return value;
  return Number.isInteger(n) ? wholeNumber(n) : value;
}

export default function CheckFlow() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: "pick" });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const rows = useRef<Record<string, HTMLButtonElement | null>>({});

  // A sample bill photo that the reader cannot read right now (busy, out of quota, not set
  // up) opens with its saved reading instead, so the sample path always works for judges.
  function fail(photo: string, message: string, sample?: SampleBill) {
    if (sample) {
      setPhase({ kind: "check", photo, values: fromExtraction(sample.saved), notes: [SAMPLE_SAVED_NOTE], sample: true });
      return;
    }
    setPhase({ kind: "error", message });
  }

  async function read(file: File, sample?: SampleBill) {
    const photo = URL.createObjectURL(file);
    setProblems([]);
    setPhase({ kind: "reading", photo });
    try {
      const upload = await shrinkPhoto(file);
      if (upload.size > MAX_UPLOAD_BYTES) {
        setPhase({ kind: "error", message: "This photo is too large. Please use one under 4 MB." });
        return;
      }
      const body = new FormData();
      body.append("photo", upload, "bill.jpg");
      const response = await fetch("/api/read", {
        method: "POST",
        body,
        // /api/read may try two models for up to 20 s each (maxDuration 60), and a phone
        // upload adds time, so the browser waits as long as the server can.
        signal: AbortSignal.timeout(60_000),
      });
      // The Vercel firewall limits photo reads per connection. Its 429 may not be our JSON,
      // so its body is not read.
      if (response.status === 429) {
        fail(photo, TOO_MANY, sample);
        return;
      }
      const data = (await response.json().catch(() => null)) as
        | (Extraction & { error?: undefined })
        | { error: string }
        | null;
      if (!response.ok || !data || "error" in data && data.error) {
        fail(photo, (data && "error" in data && data.error) || BUSY, sample);
        return;
      }
      const extraction = data as Extraction;
      setPhase({
        kind: "check",
        photo,
        values: fromExtraction(extraction),
        notes: extraction.problems,
        sample: Boolean(sample),
      });
    } catch {
      fail(photo, BUSY, sample);
    }
  }

  // A sample bill photo goes through the same reader as a camera photo.
  async function trySample(sample: SampleBill) {
    try {
      const blob = await (await fetch(sample.image)).blob();
      await read(new File([blob], `sample-bill-${sample.n}.jpg`, { type: "image/jpeg" }), sample);
    } catch {
      setPhase({
        kind: "check",
        photo: sample.image,
        values: fromExtraction(sample.saved),
        notes: [SAMPLE_SAVED_NOTE],
        sample: true,
      });
    }
  }

  function pickPhoto() {
    if (picker.current) picker.current.value = "";
    picker.current?.click();
  }

  function closeSheet(focusKey: string) {
    setEditing(null);
    requestAnimationFrame(() => rows.current[focusKey]?.focus());
  }

  function save(edit: Editing, value: string) {
    if (phase.kind !== "check") return;
    const values = { ...phase.values };
    if ("field" in edit) values[edit.field] = value.trim();
    else values.history = values.history.map((m) => (m.key === edit.month ? { ...m, units: value.trim() } : m));
    setPhase({ ...phase, values });
    setProblems([]);
    closeSheet("field" in edit ? edit.field : `month-${edit.month}`);
  }

  function submit() {
    if (phase.kind !== "check") return;
    const { href, problems: found } = resultQuery(phase.values, localTodayIso());
    setProblems(found);
    // A sample's result is marked so it is never saved on the phone (app/savedBill.ts).
    if (href) router.push(phase.sample ? `${href}&from=sample` : href);
  }

  const fileInput = (
    <input
      ref={picker}
      type="file"
      accept="image/*"
      className="sr-only"
      tabIndex={-1}
      aria-label="Photo of your bill"
      onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) void read(file);
      }}
    />
  );

  if (phase.kind !== "check") {
    return (
      <main className="flex flex-1 flex-col pb-8">
        {fileInput}
        <h1 className="mt-6 text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">
          {phase.kind === "error" ? "We could not read that photo" : "Snap your bill"}
        </h1>
        {phase.kind === "pick" && (
          <p className="mt-3 text-[16px] leading-[1.45] text-soft">
            Lay the bill flat in good light, with the readings and the units table in the frame.
            Your photo is sent once to Google Gemini to read the values. This app does not store it.
          </p>
        )}
        {phase.kind === "pick" && (
          <section className="mt-8" aria-labelledby="sample-bills-title">
            <h2 id="sample-bills-title" className="text-[17px] font-semibold">
              No bill to hand? Try a sample bill photo
            </h2>
            <p className="mt-1 text-[15px] leading-[1.45] text-soft">
              Real IESCO bills with personal details removed. Tap one to read it.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {SAMPLE_BILLS.map((sample) => (
                <button
                  key={sample.n}
                  type="button"
                  aria-label={sample.label}
                  onClick={() => void trySample(sample)}
                  className="rounded-[12px] border border-rule bg-paper p-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {/* A small static copy; the full photo is fetched only when tapped. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sample.thumb}
                    alt={sample.alt}
                    width={360}
                    height={466}
                    className="h-[150px] w-full rounded-[5px] object-cover object-top"
                  />
                  <span className="mt-2 block text-[14px] font-semibold">Sample bill {sample.n}</span>
                  <span className="block text-[13px] text-soft">{sample.caption}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        {phase.kind === "reading" && (
          <div className="mt-6" aria-live="polite">
            <PhotoCard photo={phase.photo} />
            <p className="mt-4 text-[17px] font-semibold">Reading your bill</p>
            <p className="mt-1 text-[15px] text-soft">This can take up to 30 seconds.</p>
          </div>
        )}
        {phase.kind === "error" && (
          <p role="alert" className="mt-3 text-[16px] leading-[1.45] text-red-text">
            {phase.message}
          </p>
        )}
        {phase.kind !== "reading" && (
          <div className="mt-auto flex flex-col gap-[10px] pt-12">
            <button type="button" onClick={pickPhoto} className={buttonPrimary}>
              {phase.kind === "error" ? "Retake photo" : "Take a photo"}
            </button>
            <Link href="/manual" className={buttonSecondary}>
              Type it in instead
            </Link>
          </div>
        )}
      </main>
    );
  }

  const v = phase.values;
  const found = v.history.filter((m) => m.units !== "").length;
  const unclear = v.history.filter((m) => m.units === "");
  const rowRef = (key: string) => (el: HTMLButtonElement | null) => {
    rows.current[key] = el;
  };
  const editRow = (field: FieldKey, value: string) => (
    <FieldRow
      key={field}
      ref={rowRef(field)}
      label={FIELDS[field].label.replace(" (kW)", "")}
      value={value}
      onClick={() => setEditing({ field })}
    />
  );

  return (
    <main className="flex flex-1 flex-col pb-8">
      {fileInput}
      <h1 className="mt-6 text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">
        Check what we read
      </h1>
      <p className="mt-2 text-[16px] leading-[1.45] text-soft">
        Tap any value to fix it. Your photo is sent once to Google Gemini to read the values. This app does not store it.
      </p>
      <div className="mt-6">
        <PhotoCard photo={phase.photo} />
      </div>

      <div className="mt-4">
        {editRow("disco", v.disco)}
        {editRow("tariff", v.tariff)}
        {editRow("load", v.load === "" ? "" : `${v.load} kW`)}
        {editRow("previous", shownNumber(v.previous))}
        {editRow("present", shownNumber(v.present))}
        {editRow("presentDate", v.presentDate === "" ? "" : dayMonthYear(v.presentDate))}
        {/* Optional, so an empty row says so instead of the yellow "Add". */}
        {editRow("previousDate", v.previousDate === "" ? "Optional" : dayMonthYear(v.previousDate))}
        {editRow("units", shownNumber(v.units))}
        <FieldRow label="Last 12 months" value={`${found} of ${Math.max(12, v.history.length)} found`} />
        {unclear.map((m) => (
          <FieldRow
            key={m.key}
            ref={rowRef(`month-${m.key}`)}
            label={`${monthTitle(m.key)} units`}
            value=""
            onClick={() => setEditing({ month: m.key })}
          />
        ))}
        {editRow("today", shownNumber(v.today))}
      </div>

      {phase.notes.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1 text-[15px] leading-[1.45] text-yellow-text">
          {phase.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      {problems.length > 0 && (
        <ul role="alert" className="mt-4 flex flex-col gap-1 text-[15px] leading-[1.45] text-red-text">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}

      <div className="mt-8 flex flex-col gap-[10px]">
        <button type="button" onClick={submit} className={buttonPrimary}>
          Looks right, show my units
        </button>
        <button type="button" onClick={pickPhoto} className={buttonSecondary}>
          Retake photo
        </button>
      </div>

      {editing && (
        <BottomSheet
          key={"field" in editing ? editing.field : editing.month}
          title={"field" in editing && editing.field === "today" ? "Fix today's reading" : "Fix this value"}
          label={"field" in editing ? FIELDS[editing.field].label : `${monthTitle(editing.month)} units`}
          hint={
            "field" in editing
              ? editing.field === "today"
                ? todayHint(v.present)
                : FIELDS[editing.field].hint
              : "The units for this month in the history table on your bill."
          }
          inputMode={"field" in editing ? FIELDS[editing.field].inputMode : "numeric"}
          type={"field" in editing ? FIELDS[editing.field].type : undefined}
          initial={
            "field" in editing
              ? v[editing.field]
              : (v.history.find((m) => m.key === (editing as { month: number }).month)?.units ?? "")
          }
          onSave={(value) => save(editing, value)}
          onCancel={() => closeSheet("field" in editing ? editing.field : `month-${editing.month}`)}
        />
      )}
    </main>
  );
}

// Frame 3: "Your bill photo". The photo stays on the phone. Only the upload goes to /api/read.
function PhotoCard({ photo }: { photo: string }) {
  return (
    <div className="rounded-[12px] border border-rule bg-paper p-4">
      <p className="text-[14px] text-soft">Your bill photo</p>
      {/* A local blob: URL from the camera, so next/image cannot optimise it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo} alt="The bill photo you took" className="mt-2 max-h-40 w-full rounded-[5px] object-cover" />
    </div>
  );
}
