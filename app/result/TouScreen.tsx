import Link from "next/link";
import Footer from "@/components/Footer";
import MeterRegister from "@/components/MeterRegister";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";
import { TARIFF } from "@/lib/tariff";

// Eligibility gate stop screen, Figma frame "4 Time of Use, rule does not apply".
// TARIFF.md T1 and T4: tariff A-1(b) Time of Use, or a sanctioned load of 5 kW and above, is
// never protected, so the app says so and stops instead of showing a 200-unit warning.
// The peak and off-peak rates are display only (TARIFF.md T4). The footer gives their source.
export default function TouScreen({ loadKw, tariffCode }: { loadKw: number; tariffCode: string }) {
  return (
    <>
      <main className="flex flex-1 flex-col">
        <div className="mt-12">
          <MeterRegister value="---" label="No units count here" />
        </div>
        <h1 className="mt-10 text-[30px] font-bold leading-[1.15] tracking-[-0.02em]">
          The 200-unit rule does not apply to this connection.
        </h1>
        <p className="mt-4 text-[17px] leading-[1.45] text-soft">
          Your bill shows a sanctioned load of {loadKw} kW
          {tariffCode ? ` on tariff ${tariffCode}` : ""}. Connections of{" "}
          {TARIFF.touLoadThresholdKw} kW and above are billed on Time of Use, so there is no
          protected rate to lose.
        </p>
        <div className="mt-8 grid grid-cols-2 gap-4">
          <div>
            <p className="text-[14px] text-soft">Peak</p>
            <p className="font-narrow text-[44px] leading-[1.1]">
              Rs {TARIFF.tou.peakRate.toFixed(2)}
            </p>
            <p className="text-[14px] text-soft">per unit</p>
          </div>
          <div>
            <p className="text-[14px] text-soft">Off-peak</p>
            <p className="font-narrow text-[44px] leading-[1.1]">
              Rs {TARIFF.tou.offPeakRate.toFixed(2)}
            </p>
            <p className="text-[14px] text-soft">per unit</p>
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-[10px] pt-12">
          <Link href="/sample" className={buttonPrimary}>
            Check a different bill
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
