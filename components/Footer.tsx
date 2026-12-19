import { TARIFF } from "@/lib/tariff";
import { dayMonthYear, urduDate } from "./format";

// CLAUDE.md wording rules: show the tariff source and date in the footer, label figures
// as estimates, and never claim to be official or linked to any DISCO, NEPRA or PITC.
// Wording follows the Figma Home and Result frames. Source and date come from TARIFF.
// The Urdu result uses rows 50 to 53 of the reviewed Urdu sheet (decided 20 Dec).
export default function Footer({ lang = "en" }: { lang?: "en" | "ur" }) {
  if (lang === "ur") {
    // "S.R.O. 279(I)/2026, IESCO tariff guide" -> "S.R.O. 279(I)/2026", kept left to right.
    const sro = TARIFF.source.split(",")[0];
    return (
      <footer lang="ur" dir="rtl" className="pt-6 pb-8 font-urdu text-[12px] leading-[2.4] text-soft">
        <p>
          {/* Each Latin name is isolated, so the Urdu commas keep right-to-left order. */}
          ریٹ: <bdi dir="ltr">{sro}</bdi>، <bdi>IESCO</bdi> ٹیرف گائیڈ۔ {urduDate(TARIFF.checked)} کو
          چیک کیے گئے۔ تمام رقمیں اندازہ ہیں، ٹیکس اور ایڈجسٹمنٹ کے بغیر۔ <bdi>NEPRA</bdi>،{" "}
          <bdi>PITC</bdi> یا کسی بھی <bdi>DISCO</bdi> سے کوئی تعلق نہیں۔
        </p>
      </footer>
    );
  }
  return (
    <footer className="pt-6 pb-8 text-xs leading-[1.45] text-soft">
      <p>
        Rates from {TARIFF.source}, checked {dayMonthYear(TARIFF.checked)}. Estimates
        exclude taxes and adjustments. Not affiliated with NEPRA, PITC or any DISCO.
      </p>
    </footer>
  );
}
