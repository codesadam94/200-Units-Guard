import type { Metadata } from "next";
import Link from "next/link";
import MeterRegister from "@/components/MeterRegister";
import { buttonSecondary } from "@/components/buttons";
import { SAMPLES, type SampleId } from "@/lib/samples";

export const metadata: Metadata = { title: "Pick a sample · 200 Units Guard" };

// DESIGN.md (Components): sample option, paper surface with a phase stripe on the left.
// Frame 6 stripes: red for close to the line, blue for safe, ink for the Time of Use case.
const STRIPE: Record<SampleId, string> = {
  close: "border-red",
  safe: "border-blue",
  tou: "border-ink",
};

// "Try a sample bill" leads here, Figma frame "6 Pick a sample". The samples come from the
// cached data in lib/samples.ts, so this works with no upload and no API call.
// The frame's subtitle said the samples were built from real bills. That is not verified,
// so the line says what they are instead (decided 2026-12-19).
export default function SamplePage() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <div className="mt-6">
        <MeterRegister value="199" label="A meter reading 199" />
      </div>
      <h1 className="mt-8 text-[30px] font-bold leading-[1.15] tracking-[-0.02em]">
        Pick a sample household
      </h1>
      <p className="mt-3 text-[16px] leading-[1.45] text-soft">
        Sample households based on a typical IESCO bill.
      </p>
      <ul className="mt-6 flex flex-col gap-[10px]">
        {SAMPLES.map((sample) => (
          <li key={sample.id}>
            <Link
              href={`/result?sample=${sample.id}`}
              className="block rounded-[12px] bg-paper py-4 pr-4"
            >
              <span className={`block border-l-4 pl-4 ${STRIPE[sample.id]}`}>
                <span className="block text-[17px] font-semibold">{sample.title}</span>
                <span className="mt-1 block text-[15px] leading-[1.4] text-soft">
                  {sample.description}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-10">
        <Link href="/" className={buttonSecondary}>
          Back
        </Link>
      </div>
    </main>
  );
}
