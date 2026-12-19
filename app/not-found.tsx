import type { Metadata } from "next";
import Link from "next/link";
import MeterRegister from "@/components/MeterRegister";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";

export const metadata: Metadata = { title: "Page not found · 200 Units Guard" };

// Any address the app does not know (CLAUDE.md build step 9, error and empty states).
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <div className="mt-12">
        <MeterRegister value="404" label="Page not found" />
      </div>
      <h1 className="mt-10 text-[30px] font-bold leading-[1.15] tracking-[-0.02em]">
        We could not find that page
      </h1>
      <p className="mt-4 text-[17px] leading-[1.45] text-soft">
        The link may be old or mistyped. Start again from your bill, or try a sample.
      </p>
      <div className="mt-auto flex flex-col gap-[10px] pt-12">
        <Link href="/" className={buttonPrimary}>
          Back to start
        </Link>
        <Link href="/sample" className={buttonSecondary}>
          Try a sample bill
        </Link>
      </div>
    </main>
  );
}
