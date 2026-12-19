"use client";

// The maths runs in the browser (SPEC.md 6). All numbers come from lib/forecast.ts and
// lib/tariff.ts. This file only chooses words and rounds for display, following the
// Figma result frames.
import Link from "next/link";
import { useEffect, useState } from "react";
import CliffBar from "@/components/CliffBar";
import CostBlock from "@/components/CostBlock";
import Footer from "@/components/Footer";
import HistoryBars from "@/components/HistoryBars";
import MeterRegister from "@/components/MeterRegister";
import PacePair from "@/components/PacePair";
import ShareButton from "@/components/ShareButton";
import StatusBlock, { type Tone } from "@/components/StatusBlock";
import { buttonPrimary, buttonSecondary } from "@/components/buttons";
import {
  monthLetter,
  oneDecimal,
  rupeesExact,
  rupeesRounded,
  shiftMonth,
} from "@/components/format";
import {
  crossingCost,
  daysBetween,
  forecastFromDates,
  readingGap,
  type Verdict,
} from "@/lib/forecast";
import { TARIFF, protectedStatus } from "@/lib/tariff";
import { toQuery } from "../manual/input";
import { deleteBill, isSameBill, saveBill, useSavedBill, type SavedBill } from "../savedBill";
import type { ResultInput } from "./input";
import { RESULT_TEXT, type Lang, type ResultText } from "./strings";

const TONE: Record<Verdict, Tone> = { safe: "blue", close: "yellow", danger: "red" };

// lang "ur" shows the same result in Urdu (decided 20 Dec): right to left in Noto Nastaliq
// Urdu, words from app/result/strings.ts. The meter register, cliff bar and history bars stay
// left to right with Western digits, as on bills and the Urdu Home.
// The bill behind a typed or photographed result, as remembered on this phone.
function billOf(input: ResultInput): SavedBill {
  return {
    disco: input.disco,
    tariffCode: input.tariffCode,
    loadKw: input.loadKw,
    lastReading: input.lastReading,
    lastDate: input.lastDate,
    previousDate: input.previousDate,
    bills: input.bills.map((b) => b.units),
  };
}

export default function ResultView({
  input,
  lang = "en",
  fromSample = false,
}: {
  input: ResultInput;
  lang?: Lang;
  fromSample?: boolean; // reached from a sample by a meter update or a sample bill photo
}) {
  const t = RESULT_TEXT[lang];
  // A typed or photographed bill is remembered on this phone, so next time only today's
  // meter reading is needed (app/savedBill.ts). Samples, and results reached from one, are
  // never saved.
  const remember = input.source.kind === "manual" && !fromSample;
  const savedBill = useSavedBill();
  const [deletedHere, setDeletedHere] = useState(false);
  useEffect(() => {
    if (remember) saveBill(billOf(input));
  }, [input, remember]);
  const showSaved = remember && isSameBill(savedBill, billOf(input));
  const urdu = lang === "ur";
  const unitsUsed = input.todayReading - input.lastReading;
  const f = forecastFromDates({
    unitsUsed,
    lastReadingDate: input.lastDate,
    todayDate: input.todayDate,
  });
  const cost = crossingCost({ forecastUnits: f.forecastUnits, loadKw: input.loadKw });

  // Months of the bills, oldest first, the last bill at the end. A bill photo or a sample
  // has 12, the form has 6.
  const bills = input.bills.map(({ units, month }) => ({
    units,
    month,
    letter: monthLetter(month),
    name: t.month(month),
  }));

  // TARIFF.md T1: a bill over 200 in the last 6 means this month is unprotected already.
  // Only the last 6 bills count, so a 12-month history is cut to them. protectedStatus
  // takes the newest month first.
  const recent = bills.slice(-TARIFF.lookbackMonths);
  const status = protectedStatus(recent.map((b) => b.units).reverse());

  // TARIFF.md T6: a gap above 30 days between the last two readings is flagged.
  const gap = input.previousDate ? readingGap(input.previousDate, input.lastDate) : null;

  // A forecast just over 200 (say 200.4) is danger but would round to 200, so in danger
  // the screen shows the units that crossingCost charges for month 1 (201 or more).
  const shownForecast = f.verdict === "danger" ? cost.month1Units : Math.round(f.forecastUnits);
  const tone = TONE[f.verdict];
  // Smart meters give decimal readings (2818.95 - 2744 = 74.95), so units are rounded for
  // display only. Units left round down, so the screen never shows more room than there is.
  const shownUsed = Math.round(unitsUsed);
  const unitsLeft = Math.max(0, Math.floor(f.unitsLeft));
  const canShare = status.isProtected && unitsLeft > 0;
  // Once the 30-day cycle has ended, the forecast is only the units used so far, but units
  // keep counting until the meter is read (TARIFF.md T6). So the headline says how late the
  // reading is and when this pace crosses 200 (decided 20 Dec: wording only, maths unchanged).
  const overdue = status.isProtected && f.daysLeft === 0 && f.unitsLeft > 0;
  // The same household with a new reading for today: /meter changes only those two values.
  const updateQuery = toQuery({
    disco: input.disco,
    tariffCode: input.tariffCode,
    loadKw: input.loadKw,
    lastReading: input.lastReading,
    lastDate: input.lastDate,
    previousDate: input.previousDate,
    todayReading: input.todayReading,
    todayDate: input.todayDate,
    bills: input.bills.map((b) => b.units),
  });
  const workedOut = `${rupeesExact(cost.firstMonth)} + ${cost.followingMonths} × ${rupeesExact(cost.perFollowingMonth)} = Rs ${rupeesExact(cost.total)}`;
  const usedLine = t.used(shownUsed, f.daysElapsed, oneDecimal(f.dailyRate));
  const nextLine = f.daysLeft === 0 ? t.nextDue : t.nextIn(f.daysLeft);
  // Nastaliq needs about twice the line height of Archivo. Narrow-font numbers keep theirs.
  const flow = urdu
    ? "font-urdu [&_h2]:leading-[2.1] [&_p:not(.font-narrow)]:leading-[2.3] [&_a]:leading-[2] [&_button]:leading-[2]"
    : "";

  return (
    <>
      <main
        lang={urdu ? "ur" : undefined}
        dir={urdu ? "rtl" : undefined}
        className={`flex flex-1 flex-col ${flow}`}
      >
        <p className="mt-4 text-[15px] text-soft">
          {t.top(input.disco, input.lastDate, input.todayDate)}
        </p>

        <div className="mt-4" dir="ltr">
          <MeterRegister
            value={String(unitsLeft).padStart(3, "0")}
            label={`${unitsLeft} units left`}
            rollFrom="199"
          />
        </div>
        <p className="mt-2 text-[17px]">
          {status.isProtected ? t.leftProtected : t.leftUnderLimit}
        </p>

        <div className="mt-8">
          {status.isProtected ? (
            <StatusBlock
              tone={tone}
              title={
                overdue
                  ? overdueTitle(t, daysBetween(f.nextReadingDate, input.todayDate), f.daysUntilCross)
                  : verdictTitle(t, f.verdict, shownForecast, f.unitsLeft, f.daysUntilCross)
              }
            >
              <p>
                {usedLine} {nextLine}
              </p>
            </StatusBlock>
          ) : (
            <UnprotectedBlock
              bills={recent}
              crossingMonthsAgo={status.crossingMonthsAgo ?? 0}
              usedLine={usedLine}
              t={t}
            />
          )}
        </div>

        <div className="mt-8" dir="ltr">
          <CliffBar
            used={shownUsed}
            forecast={shownForecast}
            tone={tone}
            showForecast={f.daysLeft > 0}
            usedLabel={t.barUsed(shownUsed)}
            forecastLabel={t.barForecast(shownForecast)}
          />
        </div>

        <div className="mt-8">
          <PacePair
            pace={oneDecimal(f.dailyRate)}
            safePace={f.safeDailyRate === null ? null : oneDecimal(f.safeDailyRate)}
            safeUntil={t.date(f.nextReadingDate)}
            text={t}
          />
        </div>

        {status.isProtected && (
          <div className="mt-8">
            <CostBlock
              label={f.verdict === "danger" ? t.costDanger : t.costIf}
              amount={rupeesRounded(cost.total)}
            >
              <p>
                {(f.verdict === "danger" ? t.costDangerDetail : t.costDetail)(
                  cost.month1Units,
                  cost.followingMonths,
                  cost.followingMonthUnits,
                )}{" "}
                {t.estimate}
              </p>
              <p className="mt-2">
                {t.workedOut}{" "}
                {urdu ? <bdi dir="ltr">{workedOut}</bdi> : workedOut}
                {t.fullStop}
              </p>
            </CostBlock>
          </div>
        )}

        <section className="mt-10">
          <h2 className="text-[20px] font-semibold">{t.lastBills(bills.length)}</h2>
          <p className="mt-1 text-[15px] leading-[1.45] text-soft">{historyLine(t, bills)}</p>
          {/* Urdu text starts at the right edge, where the chart's "200" label sits above the
              bars, so the Urdu screen leaves more room above the chart. */}
          <div className={urdu ? "mt-14" : "mt-6"} dir="ltr">
            <HistoryBars bills={bills} />
          </div>
        </section>

        {gap?.isLate && (
          <div className="mt-10">
            <StatusBlock
              tone="yellow"
              titleSize="small"
              title={t.lateTitle(gap.days)}
            >
              <p>{t.lateBody(t.date(input.previousDate as string), t.date(input.lastDate))}</p>
            </StatusBlock>
          </div>
        )}

        {/* Frames 2 and 7: "Share on WhatsApp" leads. The card's words ("before our bill
            jumps") fit a protected household with units left, so only then is it offered.
            "Update with today's meter" follows, as on the frames (build step 7). */}
        <div className="mt-10 flex flex-col gap-[10px]">
          {canShare && <ShareButton unitsLeft={unitsLeft} words={t} />}
          {/* Samples keep their own "today" on /meter (decided 20 Dec), so frame 9 works on any day. */}
          <Link
            href={`/meter?${updateQuery}${input.source.kind === "sample" ? "&keepDate=1" : fromSample ? "&from=sample" : ""}`}
            className={canShare ? buttonSecondary : buttonPrimary}
          >
            {t.update}
          </Link>
          {input.source.kind === "sample" ? (
            <Link href="/sample" className={buttonSecondary}>
              {t.anotherSample}
            </Link>
          ) : (
            <Link href={`/manual?${input.source.query}`} className={buttonSecondary}>
              {t.changeNumbers}
            </Link>
          )}
          <Link href="/" className={buttonSecondary}>
            {t.backToStart}
          </Link>
        </div>
        {deletedHere && !showSaved ? (
          <p role="status" className="mt-4 text-[14px] text-soft">
            {t.savedDeleted}
          </p>
        ) : (
          showSaved && (
            <p className="mt-4 text-[14px] leading-[1.45] text-soft">
              {t.savedHere}{" "}
              <button
                type="button"
                onClick={() => {
                  deleteBill();
                  setDeletedHere(true);
                }}
                className="font-semibold text-ink underline underline-offset-2"
              >
                {t.deleteSaved}
              </button>
            </p>
          )
        )}
      </main>
      {/* Outside main, so it keeps the page footer (contentinfo) landmark. */}
      <Footer lang={lang} />
    </>
  );
}

// Headline of the verdict block. Safe and danger follow the Figma frames. "Close" has no
// frame, so it uses the safe wording with a note, in yellow.
function verdictTitle(
  t: ResultText,
  verdict: Verdict,
  shownForecast: number,
  unitsLeft: number,
  daysUntilCross: number | null,
): string {
  if (verdict === "safe") return t.finishNear(shownForecast);
  if (verdict === "close") return t.finishNearClose(shownForecast);
  if (unitsLeft <= 0) return t.crossed;
  return crossLine(t, daysUntilCross ?? 1);
}

function crossLine(t: ResultText, daysUntilCross: number): string {
  const whole = Math.max(1, Math.ceil(daysUntilCross));
  return whole === 1 ? t.crossTomorrow : t.crossInDays(whole);
}

function overdueTitle(t: ResultText, daysLate: number, daysUntilCross: number | null): string {
  const late = daysLate <= 0 ? t.dueToday : t.late(daysLate);
  if (daysUntilCross === null) return `${late} ${t.countsUntilRead}`;
  return `${late} ${crossLine(t, daysUntilCross)}`;
}

// Figma: "Under 200 every month. Closest call was June at 199."
function historyLine(t: ResultText, bills: { units: number; name: string }[]): string {
  const limit = TARIFF.protectedLimitUnits;
  const over = [...bills].reverse().find((b) => b.units > limit);
  if (over) return t.historyOver(over.name, over.units);
  const max = Math.max(...bills.map((b) => b.units));
  const closest = [...bills].reverse().find((b) => b.units === max) as { name: string };
  return max < limit ? t.historyUnder(closest.name, max) : t.historyAtOrUnder(closest.name, max);
}

// No Figma frame covers a household already on unprotected rates. TARIFF.md T1: the month
// above 200 is unprotected, and so are the 6 after it.
function UnprotectedBlock({
  bills,
  crossingMonthsAgo,
  usedLine,
  t,
}: {
  bills: { units: number; month: number; name: string }[];
  crossingMonthsAgo: number;
  usedLine: string;
  t: ResultText;
}) {
  const crossing = bills[bills.length - 1 - crossingMonthsAgo];
  const lastPenaltyMonth = t.month(shiftMonth(crossing.month, TARIFF.lookbackMonths));
  return (
    <StatusBlock tone="red" title={t.unprotectedTitle(lastPenaltyMonth)}>
      <p>{t.unprotectedBody(crossing.name, crossing.units, TARIFF.lookbackMonths)}</p>
      <p className="mt-2">{usedLine}</p>
    </StatusBlock>
  );
}
