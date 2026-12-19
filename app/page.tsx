import Link from "next/link";
import Footer from "@/components/Footer";
import MeterRegister from "@/components/MeterRegister";
import SavedBillCard from "@/components/SavedBillCard";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";

// Home, Figma frame "1 Home". Only working entry points are shown: "Snap my bill" appears
// once the vision key is set on the server, so production never shows a button that leads
// to "not set up yet". Only whether the key exists is read here, never its value.
export default function Home() {
  const photoReady = Boolean(process.env.GEMINI_API_KEY);
  return (
    <>
      <main className="flex flex-1 flex-col">
        <div className="mt-12">
          <MeterRegister value="199" label="A meter reading 199" />
        </div>
        <p className="mt-4 text-[14px] text-soft">
          A meter at 199. One more unit changes your bill.
        </p>
        <h1 className="mt-12 text-[36px] font-bold leading-[1.1] tracking-[-0.02em]">
          How close is your home to 200 units?
        </h1>
        <p className="mt-5 text-[17px] leading-[1.45] text-soft">
          Cross 200 in a single month and this bill plus the next six are charged at unprotected
          rates. Check where you stand from a photo of your bill.
        </p>
        {/* A bill remembered on this phone: next time, only today's meter reading. */}
        <SavedBillCard />
        <div className="mt-auto flex flex-col gap-[10px] pt-12">
          <Link href="/sample" className={buttonPrimary}>
            Try a sample bill
          </Link>
          <div className={photoReady ? "grid grid-cols-2 gap-[10px]" : ""}>
            {photoReady && (
              <Link href="/check" className={buttonSecondary}>
                Snap my bill
              </Link>
            )}
            <Link href="/manual" className={buttonSecondary}>
              Type it in
            </Link>
          </div>
        </div>
      </main>
      {/* Outside main, so it keeps the page footer (contentinfo) landmark. */}
      <Footer />
    </>
  );
}
