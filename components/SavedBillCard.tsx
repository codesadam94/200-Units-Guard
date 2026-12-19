"use client";

// Home's card for the bill remembered on this phone (app/savedBill.ts): next time, only
// today's meter reading is needed. "Delete saved bill" removes it at once. A bill more than
// 60 days old is too old to forecast from (app/manual/input.ts), so it offers only delete.
import Link from "next/link";
import { useState } from "react";
import { daysBetween } from "@/lib/forecast";
import { deleteBill, meterHref, useSavedBill } from "@/app/savedBill";
import { buttonPrimary, buttonSecondary } from "./buttons";
import { dayMonth, localTodayIso, urduDayMonth } from "./format";

const MAX_AGE_DAYS = 60;

// Urdu rows S1 to S6 of urdu-review/saved-bill-urdu.md.
const WORDS = {
  en: {
    saved: (disco: string, date: string) =>
      `Your ${disco ? `${disco} ` : ""}bill from ${date} is saved on this phone.`,
    tooOld: (disco: string, date: string) =>
      `Your saved ${disco ? `${disco} ` : ""}bill from ${date} is too old to use. Use your latest bill.`,
    update: "Update with today's meter",
    remove: "Delete saved bill",
    removed: "Saved bill deleted.",
    date: dayMonth,
  },
  ur: {
    saved: (disco: string, date: string) =>
      `آپ کا ${disco ? `${disco} ` : ""}بل (${date}) اس فون پر محفوظ ہے۔`,
    tooOld: (disco: string, date: string) =>
      `آپ کا محفوظ ${disco ? `${disco} ` : ""}بل (${date}) بہت پرانا ہے۔ اپنا تازہ بل استعمال کریں۔`,
    update: "آج کی میٹر ریڈنگ ڈالیں",
    remove: "محفوظ بل مٹائیں",
    removed: "محفوظ بل مٹا دیا گیا۔",
    date: urduDayMonth,
  },
};

export default function SavedBillCard({ lang = "en" }: { lang?: "en" | "ur" }) {
  const bill = useSavedBill();
  const [removed, setRemoved] = useState(false);
  const w = WORDS[lang];
  const urdu = lang === "ur" ? "font-urdu leading-[2]" : "";

  if (removed && !bill) {
    return (
      <p role="status" className={`mt-6 text-[15px] text-soft ${urdu}`}>
        {w.removed}
      </p>
    );
  }
  if (!bill) return null;

  const today = localTodayIso();
  const tooOld = daysBetween(bill.lastDate, today) > MAX_AGE_DAYS;
  const disco = bill.disco;

  return (
    <section
      aria-label={lang === "ur" ? "محفوظ بل" : "Saved bill"}
      className="mt-6 rounded-[12px] border border-rule bg-paper p-4"
    >
      <p className={`text-[16px] ${lang === "ur" ? "font-urdu leading-[2]" : "leading-[1.45]"}`}>
        {tooOld ? w.tooOld(disco, w.date(bill.lastDate)) : w.saved(disco, w.date(bill.lastDate))}
      </p>
      <div className="mt-3 flex flex-col gap-[10px]">
        {!tooOld && (
          <Link href={meterHref(bill, today)} className={`${buttonPrimary} ${urdu}`}>
            {w.update}
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            deleteBill();
            setRemoved(true);
          }}
          className={`${buttonSecondary} ${urdu}`}
        >
          {w.remove}
        </button>
      </div>
    </section>
  );
}
