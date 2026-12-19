"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

// DESIGN.md (Components): top bar, app name left, "اردو" toggle right. The app name goes
// Home on every screen. The toggle leads to the Urdu Home and back (DESIGN.md prototype
// flow). Only Home is in Urdu (SPEC.md 5.1), so from any other screen it opens the Urdu Home.
// The result screen is the exception (decided 20 Dec): there the toggle switches the same
// result between English and Urdu with lang=ur, and the numbers in the link stay as they are.
export default function TopBar() {
  const pathname = usePathname();
  if (pathname === "/result") {
    return (
      <Suspense fallback={<Bar urdu={false} homeHref="/" toggleHref="/ur" />}>
        <ResultBar />
      </Suspense>
    );
  }
  const urdu = pathname === "/ur";
  return <Bar urdu={urdu} homeHref={urdu ? "/ur" : "/"} toggleHref={urdu ? "/" : "/ur"} />;
}

function ResultBar() {
  const params = useSearchParams();
  const urdu = params.get("lang") === "ur";
  const next = new URLSearchParams(params.toString());
  if (urdu) next.delete("lang");
  else next.set("lang", "ur");
  return <Bar urdu={urdu} homeHref={urdu ? "/ur" : "/"} toggleHref={`/result?${next.toString()}`} />;
}

function Bar({ urdu, homeHref, toggleHref }: { urdu: boolean; homeHref: string; toggleHref: string }) {
  return (
    <header className="flex items-center justify-between pt-7 pb-2">
      {urdu ? (
        <Link href={homeHref} lang="ur" dir="rtl" className="font-urdu text-[17px] font-bold leading-[2]">
          200 یونٹ گارڈ
        </Link>
      ) : (
        <Link href={homeHref} className="text-base font-semibold">
          200 Units Guard
        </Link>
      )}
      {urdu ? (
        <Link href={toggleHref} lang="en" className="text-[17px] font-medium">
          English
        </Link>
      ) : (
        // The phone's own Arabic-script font, so English pages never download the 239 KB
        // Nastaliq font just for this one word. The Urdu Home loads it.
        <Link href={toggleHref} lang="ur" className="text-[17px] leading-[2]">
          اردو
        </Link>
      )}
    </header>
  );
}
