import type { Metadata } from "next";
import Link from "next/link";
import MeterRegister from "@/components/MeterRegister";
import SavedBillCard from "@/components/SavedBillCard";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";
import { TARIFF } from "@/lib/tariff";

export const metadata: Metadata = {
  title: "200 یونٹ گارڈ",
  description: "اپنے بل کی تصویر سے دیکھیں آپ کا گھر 200 یونٹ سے کتنا دور ہے۔",
};

const URDU_MONTHS = [
  "جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون",
  "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر",
];

// "2026-12-16" -> "16 دسمبر 2026"
function urduDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${URDU_MONTHS[month - 1]} ${year}`;
}

// Home in Urdu, Figma frame "12 Home in Urdu", word for word. Only Home is in Urdu (SPEC.md
// 5.1). The buttons lead to the same English screens. DESIGN.md (Type): Noto Nastaliq Urdu
// with generous line height. Like the English Home, Snap my bill shows only once the vision
// key is set on the server.
export default function UrduHome() {
  const photoReady = Boolean(process.env.GEMINI_API_KEY);
  return (
    <div lang="ur" dir="rtl" className="flex flex-1 flex-col font-urdu">
      <main className="flex flex-1 flex-col">
        {/* The register sits on the left, as on frame 12, and reads left to right. */}
        <div dir="ltr" className="mt-12">
          <MeterRegister value="199" label="میٹر کی ریڈنگ 199" />
        </div>
        <p className="mt-4 text-[14px] leading-[2.4] text-soft">
          میٹر 199 پر ہے۔ ایک یونٹ اور، اور بل بدل جاتا ہے۔
        </p>
        <h1 className="mt-8 text-[32px] font-bold leading-[2.2]">
          آپ کا گھر 200 یونٹ سے کتنا دور ہے؟
        </h1>
        <p className="mt-4 text-[17px] leading-[2.4] text-soft">
          ایک مہینے میں 200 سے اوپر گئے تو یہ بل اور اگلے چھ بل نان پروٹیکٹڈ ریٹ پر آئیں گے۔
          اپنے بل کی تصویر سے دیکھیں آپ کہاں کھڑے ہیں۔
        </p>
        {/* A bill remembered on this phone, in Urdu (saved-bill sheet rows S1 to S5). */}
        <SavedBillCard lang="ur" />
        <div className="mt-auto flex flex-col gap-[10px] pt-10">
          <Link href="/sample" className={`${buttonPrimary} font-urdu leading-[2]`}>
            نمونہ بل آزمائیں
          </Link>
          <div className={photoReady ? "grid grid-cols-2 gap-[10px]" : ""}>
            <Link href="/manual" className={`${buttonSecondary} font-urdu leading-[2]`}>
              خود لکھیں
            </Link>
            {photoReady && (
              <Link href="/check" className={`${buttonSecondary} font-urdu leading-[2]`}>
                بل کی تصویر لیں
              </Link>
            )}
          </div>
        </div>
      </main>
      {/* CLAUDE.md wording rules, in Urdu: tariff source and date, estimates, not official.
          The S.R.O. number is kept left to right so it reads 279(I)/2026. */}
      <footer className="pt-6 pb-8 text-[12px] leading-[2.4] text-soft">
        <p>
          نرخ ایس آر او <bdi dir="ltr">279(I)/2026</bdi> سے، {urduDate(TARIFF.checked)} کو دیکھے
          گئے۔ ٹیکس اور ایڈجسٹمنٹ شامل نہیں۔ نیپرا، پی آئی ٹی سی یا کسی ڈسکو سے وابستہ نہیں۔
        </p>
      </footer>
    </div>
  );
}
