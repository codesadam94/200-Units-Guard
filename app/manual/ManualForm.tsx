"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Field, { inputClass } from "@/components/Field";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";
import { localTodayIso, readingNumber } from "@/components/format";
import { BILL_COUNT, toQuery, validate, type Errors, type RawForm } from "./input";

const FIELD_ORDER = ["load", "last", "lastDate", "prevDate", "now", "bills"] as const;

const BILL_LABELS = [
  "Bill 6 months ago",
  "Bill 5 months ago",
  "Bill 4 months ago",
  "Bill 3 months ago",
  "Bill 2 months ago",
  "Last bill",
];

// Today's reading can only be higher than the last bill's, so once that reading is typed the
// field says so, which heads off the most common mistake before the form is sent.
function higherThanLast(lastText: string): string | undefined {
  const value = lastText.replace(/[\s,]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return undefined;
  return `Higher than ${readingNumber(Number(value))}, your last bill's reading.`;
}

export default function ManualForm({ initial }: { initial: RawForm }) {
  const router = useRouter();
  const [form, setForm] = useState<RawForm>({
    disco: initial.disco,
    tariff: initial.tariff,
    load: initial.load,
    last: initial.last,
    lastDate: initial.lastDate,
    prevDate: initial.prevDate ?? "",
    now: initial.now,
    // A photo result can carry up to 12 bills. The form shows the last 6.
    bills:
      initial.bills.length >= BILL_COUNT
        ? initial.bills.slice(-BILL_COUNT)
        : Array(BILL_COUNT).fill(""),
  });
  const [errors, setErrors] = useState<Errors>({});

  function update(key: Exclude<keyof RawForm, "bills">, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function updateBill(index: number, value: string) {
    setForm((f) => ({ ...f, bills: f.bills.map((b, i) => (i === index ? value : b)) }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // Today's date is the user's own, taken when the form is sent, so the result URL
    // gives the same answer wherever and whenever it is opened.
    const result = validate(form, localTodayIso());
    setErrors(result.errors);
    if (result.input) {
      router.push(`/result?${toQuery(result.input)}`);
      return;
    }
    // Move focus to the first field with a problem, so keyboard and screen reader users
    // land on the message.
    const first = FIELD_ORDER.find((key) => result.errors[key]);
    if (first) document.getElementById(first === "bills" ? "bill-0" : first)?.focus();
  }

  return (
    <main className="flex flex-1 flex-col pb-8">
      <h1 className="mt-6 text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">
        Type in your numbers
      </h1>
      <p className="mt-2 text-[16px] leading-[1.45] text-soft">
        You will find all of these on your last bill.
      </p>

      <form noValidate onSubmit={submit} className="mt-6 flex flex-col gap-5">
        {errors.today && (
          <p role="alert" className="text-[14px] text-red-text">
            {errors.today}
          </p>
        )}
        <Field
          id="disco"
          label="Electricity company"
          autoComplete="off"
          value={form.disco}
          onChange={(e) => update("disco", e.target.value)}
        />
        <Field
          id="load"
          label="Sanctioned load (kW)"
          inputMode="decimal"
          autoComplete="off"
          value={form.load}
          error={errors.load}
          onChange={(e) => update("load", e.target.value)}
        />
        <Field
          id="last"
          label="Reading on your last bill"
          inputMode="decimal"
          autoComplete="off"
          value={form.last}
          error={errors.last}
          onChange={(e) => update("last", e.target.value)}
        />
        <Field
          id="lastDate"
          label="Date of that reading"
          type="date"
          value={form.lastDate}
          error={errors.lastDate}
          onChange={(e) => update("lastDate", e.target.value)}
        />
        {/* TESTS.md G: with this date, a gap above 30 days shows the late-reading flag. */}
        <Field
          id="prevDate"
          label="Date of the reading before that (optional, from your previous bill)"
          type="date"
          value={form.prevDate ?? ""}
          error={errors.prevDate}
          onChange={(e) => update("prevDate", e.target.value)}
        />
        <Field
          id="now"
          label="Today's meter reading"
          inputMode="decimal"
          autoComplete="off"
          value={form.now}
          error={errors.now}
          hint={higherThanLast(form.last)}
          onChange={(e) => update("now", e.target.value)}
        />

        <fieldset aria-describedby={errors.bills ? "bills-error" : undefined}>
          <legend className="text-[14px] text-soft">
            Units in each of your last {BILL_COUNT} bills
          </legend>
          <div className="mt-2 grid grid-cols-6 gap-2">
            {form.bills.map((value, i) => (
              <input
                key={i}
                id={`bill-${i}`}
                aria-label={BILL_LABELS[i]}
                aria-invalid={errors.bills ? true : undefined}
                inputMode="numeric"
                autoComplete="off"
                value={value}
                onChange={(e) => updateBill(i, e.target.value)}
                className={`h-[38px] px-0 text-center text-[15px] ${inputClass}`}
              />
            ))}
          </div>
          {errors.bills && (
            <p id="bills-error" className="mt-1 text-[14px] text-red-text">
              {errors.bills}
            </p>
          )}
        </fieldset>

        <div className="mt-2 flex flex-col gap-[10px]">
          <button type="submit" className={buttonPrimary}>
            Show my units
          </button>
          <Link href="/" className={buttonSecondary}>
            Back
          </Link>
        </div>
      </form>
    </main>
  );
}
