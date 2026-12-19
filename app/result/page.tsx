import type { Metadata } from "next";
import Link from "next/link";
import { buttonPrimary } from "@/components/buttons";
import { fromQuery } from "../manual/input";
import ResultView from "./ResultView";

export const metadata: Metadata = { title: "Your units · 200 Units Guard" };

// Result screen, Figma frames "2 Result, close to the line" and "7 Result, comfortably
// safe". Every input is in the URL and checked again here, so an edited or broken link
// shows a clear message instead of wrong numbers.
export default async function ResultPage({ searchParams }: PageProps<"/result">) {
  const { input } = fromQuery(await searchParams);

  if (!input) {
    return (
      <main className="flex flex-1 flex-col pb-8">
        <h1 className="mt-6 text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">
          We could not read those numbers
        </h1>
        <p className="mt-3 text-[16px] leading-[1.45] text-soft">
          This link is missing a value or has one that does not add up. Type your numbers in
          again to see your units.
        </p>
        <div className="mt-8">
          <Link href="/manual" className={buttonPrimary}>
            Type them in again
          </Link>
        </div>
      </main>
    );
  }

  return <ResultView input={input} />;
}
