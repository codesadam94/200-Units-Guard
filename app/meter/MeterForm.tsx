"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Field from "@/components/Field";
import MeterRegister from "@/components/MeterRegister";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";
import { dayMonth, localTodayIso, wholeNumber } from "@/components/format";
import { toQuery, validate, type ManualInput } from "../manual/input";

// Figma frame 9, typed: the dark panel shows the meter register with the digits as typed,
// and the line under it follows frame 9's words. The help text is frame 11's.
export default function MeterForm({ input, backHref }: { input: ManualInput; backHref: string }) {
  const router = useRouter();
  const [reading, setReading] = useState("");
  const [error, setError] = useState<string | null>(null);

  const typed = Number(reading.replace(/[\s,]/g, ""));
  const valid = reading.trim() !== "" && Number.isFinite(typed);
  // Five wheels as on frame 9, whole units only (the red digit after the decimal is not counted).
  const register = valid ? String(Math.floor(typed)).padStart(5, "0").slice(-5) : "-----";
  const usedSince = valid && typed >= input.lastReading ? Math.round(typed - input.lastReading) : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const { input: updated, errors } = validate(
      {
        disco: input.disco,
        tariff: input.tariffCode,
        load: String(input.loadKw),
        last: String(input.lastReading),
        lastDate: input.lastDate,
        now: reading,
        bills: input.bills.map(String),
      },
      localTodayIso(),
    );
    if (!updated) {
      setError(errors.now ?? errors.lastDate ?? errors.today ?? Object.values(errors)[0] ?? null);
      document.getElementById("reading")?.focus();
      return;
    }
    router.push(`/result?${toQuery(updated)}`);
  }

  return (
    <main className="flex flex-1 flex-col pb-8">
      <h1 className="mt-6 text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">
        Today&apos;s meter reading
      </h1>
      <p className="mt-2 text-[16px] leading-[1.45] text-soft">
        Type the black digits only. Ignore the red digit after the decimal, if your meter has one.
      </p>

      <div className="mt-6 flex justify-center rounded-[12px] bg-ink px-4 py-8">
        <MeterRegister
          value={register}
          label={valid ? `Meter reading ${Math.floor(typed)}` : "No reading yet"}
        />
      </div>

      <form noValidate onSubmit={submit} className="mt-6 flex flex-1 flex-col">
        <Field
          id="reading"
          label="Today's meter reading"
          inputMode="decimal"
          autoComplete="off"
          value={reading}
          error={error ?? undefined}
          onChange={(event) => {
            setReading(event.target.value);
            setError(null);
          }}
        />
        <p aria-live="polite" className="mt-3 text-[16px] leading-[1.45] text-soft">
          Your last bill was read at {wholeNumber(input.lastReading)} on {dayMonth(input.lastDate)}
          {usedSince === null ? "." : `, so you have used ${usedSince} units since.`}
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
    </main>
  );
}
