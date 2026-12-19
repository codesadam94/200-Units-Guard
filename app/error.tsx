"use client";

import Link from "next/link";
import MeterRegister from "@/components/MeterRegister";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";

// Shown if a screen fails while loading (CLAUDE.md build step 9, error states). Nothing is
// stored, so trying again or starting over loses nothing.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <div className="mt-12">
        <MeterRegister value="---" label="Something went wrong" />
      </div>
      <h1 className="mt-10 text-[30px] font-bold leading-[1.15] tracking-[-0.02em]">
        Something went wrong on this screen
      </h1>
      <p className="mt-4 text-[17px] leading-[1.45] text-soft">
        Please try again. If it keeps happening, start over or type your numbers in.
      </p>
      <div className="mt-auto flex flex-col gap-[10px] pt-12">
        <button type="button" onClick={reset} className={buttonPrimary}>
          Try again
        </button>
        <Link href="/" className={buttonSecondary}>
          Back to start
        </Link>
      </div>
    </main>
  );
}
