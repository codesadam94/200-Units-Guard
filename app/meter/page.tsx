import type { Metadata } from "next";
import Link from "next/link";
import { buttonPrimary } from "@/components/buttons";
import { first, rawFromQuery, toQuery, validate } from "../manual/input";
import MeterForm from "./MeterForm";

export const metadata: Metadata = { title: "Today's meter reading · 200 Units Guard" };

// "Update with today's meter" on a result leads here (Figma frame 9, build step 7). This is the
// typed path: the meter photo joins it once a meter reader exists. The result's own values
// travel in the URL, and only today's reading and date change.
export default async function MeterPage({ searchParams }: PageProps<"/meter">) {
  const params = await searchParams;
  const raw = rawFromQuery(params);
  // A sample household keeps its own "today" (decided 20 Dec), so frame 9 works on any day.
  const keepDate = first(params, "keepDate") === "1";
  // The values must still make a result, using the reading and date they came with.
  const { input } = validate(raw, raw.today);
  if (!input) {
    return (
      <main className="flex flex-1 flex-col pb-8">
        <h1 className="mt-6 text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">
          Start from your bill
        </h1>
        <p className="mt-3 text-[16px] leading-[1.45] text-soft">
          Today&apos;s reading updates a result, so it needs your bill first. Type your bill in or
          try a sample.
        </p>
        <div className="mt-8">
          <Link href="/" className={buttonPrimary}>
            Back to start
          </Link>
        </div>
      </main>
    );
  }
  // A sample, or a result that came from one, is never saved on the phone (app/savedBill.ts),
  // so both ways out of this screen keep the mark.
  const fromSample = keepDate || first(params, "from") === "sample";
  const mark = fromSample ? "&from=sample" : "";
  return (
    <MeterForm
      input={input}
      backHref={`/result?${toQuery(input)}${mark}`}
      keepDate={keepDate}
      fromSample={fromSample}
    />
  );
}
