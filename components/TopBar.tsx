"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// DESIGN.md (Components): top bar, app name left, "اردو" toggle right. The app name goes
// Home on every screen. The toggle leads to the Urdu Home and back (DESIGN.md prototype
// flow). Only Home is in Urdu (SPEC.md 5.1), so from any other screen it opens the Urdu Home.
export default function TopBar() {
  const urdu = usePathname() === "/ur";
  return (
    <header className="flex items-center justify-between pt-7 pb-2">
      {urdu ? (
        <Link href="/ur" lang="ur" dir="rtl" className="font-urdu text-[17px] font-bold leading-[2]">
          200 یونٹ گارڈ
        </Link>
      ) : (
        <Link href="/" className="text-base font-semibold">
          200 Units Guard
        </Link>
      )}
      {urdu ? (
        <Link href="/" lang="en" className="text-[17px] font-medium">
          English
        </Link>
      ) : (
        // The phone's own Arabic-script font, so English pages never download the 239 KB
        // Nastaliq font just for this one word. The Urdu Home loads it.
        <Link href="/ur" lang="ur" className="text-[17px] leading-[2]">
          اردو
        </Link>
      )}
    </header>
  );
}
