import type { Metadata } from "next";
import Link from "next/link";
import { buttonPrimary } from "@/components/buttons";
import { sampleById } from "@/lib/samples";
import { eligibility } from "@/lib/tariff";
import { first, fromQuery } from "../manual/input";
import { fromManual, fromSample } from "./input";
import LifelineScreen from "./LifelineScreen";
import ResultView from "./ResultView";
import TouScreen from "./TouScreen";

export const metadata: Metadata = { title: "Your units · 200 Units Guard" };

// Result screen, Figma frames "2 Result, close to the line" and "7 Result, comfortably
// safe". A sample (/result?sample=close) comes from the cached data in lib/samples.ts with
// no API call. Typed numbers travel in the URL and are checked again here, so an edited or
// broken link shows a clear message instead of wrong numbers.
export default async function ResultPage({ searchParams }: PageProps<"/result">) {
  const params = await searchParams;
  const sampleId = typeof params.sample === "string" ? params.sample : undefined;
  // The اردو toggle adds lang=ur to the same result (decided 20 Dec). Other screens stay English.
  const lang = first(params, "lang") === "ur" ? "ur" : "en";

  if (sampleId !== undefined) {
    const sample = sampleById(sampleId);
    if (!sample) {
      return (
        <Problem
          title="We could not find that sample"
          body="This link points to a sample household that does not exist. Pick one of the three samples instead."
          href="/sample"
          action="Pick a sample"
        />
      );
    }
    // SPEC.md 6 and TARIFF.md T1: Time of Use (A-1(b), or 5 kW and above) stops here.
    const gate = eligibility({
      tariffCode: sample.tariff_code,
      sanctionedLoadKw: sample.sanctioned_load_kw,
    });
    if (gate === "tou") {
      return <TouScreen loadKw={sample.sanctioned_load_kw} tariffCode={sample.tariff_code} />;
    }
    return <ResultView input={fromSample(sample)} lang={lang} />;
  }

  // A bill photo can carry a Time of Use tariff or a load of 5 kW and above. That stops at
  // the frame 4 screen before any other check (SPEC.md 6, TARIFF.md T1 and T4).
  const load = Number(first(params, "load"));
  const tariff = first(params, "tariff");
  const gate =
    Number.isFinite(load) && load > 0
      ? eligibility({ tariffCode: tariff, sanctionedLoadKw: load })
      : "eligible";
  if (gate === "tou") {
    return <TouScreen loadKw={load} tariffCode={tariff} />;
  }

  // TESTS.md E: a lifeline bill gets a note and the manual flow. The form gets back whatever
  // numbers the link has, without the lifeline code, so a misread tariff can still be checked.
  // A bill photo sends no reading for today, so the values are passed on as they are.
  if (gate === "lifeline") {
    const keep = new URLSearchParams();
    for (const key of ["disco", "load", "last", "lastDate", "now", "today", "bills"]) {
      const value = first(params, key);
      if (value !== "") keep.set(key, value);
    }
    return <LifelineScreen tariffCode={tariff} manualHref={`/manual?${keep.toString()}`} />;
  }

  const { input } = fromQuery(params);
  if (!input) {
    return (
      <Problem
        title="We could not read those numbers"
        body="This link is missing a value or has one that does not add up. Type your numbers in again to see your units."
        href="/manual"
        action="Type them in again"
      />
    );
  }
  // from=sample marks a result reached from a sample (a meter update or a sample bill photo),
  // which is never saved on the phone (app/savedBill.ts).
  return <ResultView input={fromManual(input)} lang={lang} fromSample={first(params, "from") === "sample"} />;
}

function Problem({
  title,
  body,
  href,
  action,
}: {
  title: string;
  body: string;
  href: string;
  action: string;
}) {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <h1 className="mt-6 text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">{title}</h1>
      <p className="mt-3 text-[16px] leading-[1.45] text-soft">{body}</p>
      <div className="mt-8">
        <Link href={href} className={buttonPrimary}>
          {action}
        </Link>
      </div>
    </main>
  );
}
