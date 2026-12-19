import Link from "next/link";
import Footer from "@/components/Footer";
import MeterRegister from "@/components/MeterRegister";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";

// Lifeline bills (TESTS.md E: "Note + manual flow", SPEC.md 3 and 6). TARIFF.md T2 and T3:
// lifeline has its own rates and no slab benefit, and it is out of scope for v1. So the app
// says so and offers manual entry, which carries no tariff code, for a bill that was misread.
export default function LifelineScreen({
  tariffCode,
  manualHref,
}: {
  tariffCode: string;
  manualHref: string;
}) {
  return (
    <>
      <main className="flex flex-1 flex-col">
        <div className="mt-12">
          <MeterRegister value="---" label="No units count here" />
        </div>
        <h1 className="mt-10 text-[30px] font-bold leading-[1.15] tracking-[-0.02em]">
          This app does not cover lifeline connections yet.
        </h1>
        <p className="mt-4 text-[17px] leading-[1.45] text-soft">
          Your bill shows tariff {tariffCode}. Lifeline connections have their own rates and no
          slab benefit, so the 200-unit count here does not fit them.
        </p>
        <p className="mt-3 text-[17px] leading-[1.45] text-soft">
          If your bill is not on lifeline, type your numbers in to see your units.
        </p>
        <div className="mt-auto flex flex-col gap-[10px] pt-12">
          <Link href={manualHref} className={buttonPrimary}>
            Type my numbers in
          </Link>
          <Link href="/" className={buttonSecondary}>
            Back to start
          </Link>
        </div>
      </main>
      {/* Outside main, so it keeps the page footer (contentinfo) landmark. */}
      <Footer />
    </>
  );
}
