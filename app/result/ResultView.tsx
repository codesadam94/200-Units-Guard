"use client";

// The maths runs in the browser (SPEC.md 6). All numbers come from lib/forecast.ts and
// lib/tariff.ts. This file only chooses words and rounds for display, following the
// Figma result frames.
import Link from "next/link";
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
  countWord,
  dayMonth,
  days,
  monthLetter,
  monthName,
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
import type { ResultInput } from "./input";

const TONE: Record<Verdict, Tone> = { safe: "blue", close: "yellow", danger: "red" };

export default function ResultView({ input }: { input: ResultInput }) {
  const limit = TARIFF.protectedLimitUnits;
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
    name: monthName(month),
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
    todayReading: input.todayReading,
    todayDate: input.todayDate,
    bills: input.bills.map((b) => b.units),
  });
  const usedLine = `You have used ${shownUsed} units in ${days(f.daysElapsed)}, about ${oneDecimal(f.dailyRate)} a day.`;
  const nextLine =
    f.daysLeft === 0
      ? "The next reading is due now."
      : `The next reading is in ${days(f.daysLeft)}.`;

  return (
    <>
      <main className="flex flex-1 flex-col">
        <p className="mt-4 text-[15px] text-soft">
          {input.disco || "Your"} bill, last read {dayMonth(input.lastDate)}. Today is{" "}
          {dayMonth(input.todayDate)}.
        </p>

        <div className="mt-4">
          <MeterRegister
            value={String(unitsLeft).padStart(3, "0")}
            label={`${unitsLeft} units left`}
            rollFrom="199"
          />
        </div>
        <p className="mt-2 text-[17px]">
          {status.isProtected
            ? "units left before you lose protected rates"
            : "units left under 200 this month"}
        </p>

        <div className="mt-8">
          {status.isProtected ? (
            <StatusBlock
              tone={tone}
              title={
                overdue
                  ? overdueTitle(daysBetween(f.nextReadingDate, input.todayDate), f.daysUntilCross)
                  : verdictTitle(f.verdict, shownForecast, f.unitsLeft, f.daysUntilCross)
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
            />
          )}
        </div>

        <div className="mt-8">
          <CliffBar
            used={shownUsed}
            forecast={shownForecast}
            tone={tone}
            showForecast={f.daysLeft > 0}
          />
        </div>

        <div className="mt-8">
          <PacePair
            pace={oneDecimal(f.dailyRate)}
            safePace={f.safeDailyRate === null ? null : oneDecimal(f.safeDailyRate)}
            safeUntil={dayMonth(f.nextReadingDate)}
          />
        </div>

        {status.isProtected && (
          <div className="mt-8">
            <CostBlock
              label={
                f.verdict === "danger"
                  ? "Crossing will cost you about"
                  : `If you did cross ${limit}, it would cost about`
              }
              amount={rupeesRounded(cost.total)}
            >
              <p>
                {f.verdict === "danger"
                  ? `Over this bill and the next ${countWord(cost.followingMonths)}, if you reach ${cost.month1Units} units now and use about ${cost.followingMonthUnits} a month after.`
                  : `Over this bill and the next ${countWord(cost.followingMonths)}, at ${cost.month1Units} units now and about ${cost.followingMonthUnits} a month after.`}{" "}
                Estimate, excluding taxes and adjustments.
              </p>
              <p className="mt-2">
                How this is worked out: {rupeesExact(cost.firstMonth)} + {cost.followingMonths} ×{" "}
                {rupeesExact(cost.perFollowingMonth)} = Rs {rupeesExact(cost.total)}.
              </p>
            </CostBlock>
          </div>
        )}

        <section className="mt-10">
          <h2 className="text-[20px] font-semibold">Your last {bills.length} bills</h2>
          <p className="mt-1 text-[15px] leading-[1.45] text-soft">{historyLine(bills)}</p>
          <div className="mt-6">
            <HistoryBars bills={bills} />
          </div>
        </section>

        {gap?.isLate && (
          <div className="mt-10">
            <StatusBlock
              tone="yellow"
              titleSize="small"
              title={`Your last bill covered ${gap.days} days`}
            >
              <p>
                Readings on {dayMonth(input.previousDate as string)} and {dayMonth(input.lastDate)}.
                Each extra day adds units. On reading day, upload your own meter photo in the
                government Power Smart app.
              </p>
            </StatusBlock>
          </div>
        )}

        {/* Frames 2 and 7: "Share on WhatsApp" leads. The card's words ("before our bill
            jumps") fit a protected household with units left, so only then is it offered.
            "Update with today's meter" follows, as on the frames (build step 7). */}
        <div className="mt-10 flex flex-col gap-[10px]">
          {canShare && <ShareButton unitsLeft={unitsLeft} />}
          {/* Samples keep their own "today" on /meter (decided 20 Dec), so frame 9 works on any day. */}
          <Link
            href={`/meter?${updateQuery}${input.source.kind === "sample" ? "&keepDate=1" : ""}`}
            className={canShare ? buttonSecondary : buttonPrimary}
          >
            Update with today&apos;s meter
          </Link>
          {input.source.kind === "sample" ? (
            <Link href="/sample" className={buttonSecondary}>
              Try another sample
            </Link>
          ) : (
            <Link href={`/manual?${input.source.query}`} className={buttonSecondary}>
              Change my numbers
            </Link>
          )}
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

// Headline of the verdict block. Safe and danger follow the Figma frames. "Close" has no
// frame, so it uses the safe wording with a note, in yellow.
function verdictTitle(
  verdict: Verdict,
  shownForecast: number,
  unitsLeft: number,
  daysUntilCross: number | null,
): string {
  if (verdict === "safe") return `At your pace you will finish near ${shownForecast}.`;
  if (verdict === "close")
    return `At your pace you will finish near ${shownForecast}, close to 200.`;
  if (unitsLeft <= 0) return "You have already crossed 200 this month.";
  const whole = Math.max(1, Math.ceil(daysUntilCross ?? 1));
  return `At your pace you will cross 200 ${whole === 1 ? "tomorrow" : `in ${whole} days`}.`;
}

function overdueTitle(daysLate: number, daysUntilCross: number | null): string {
  const late =
    daysLate <= 0 ? "Your reading is due today." : `Your reading is ${days(daysLate)} late.`;
  if (daysUntilCross === null) return `${late} Units count until it is read.`;
  const whole = Math.max(1, Math.ceil(daysUntilCross));
  return `${late} At your pace you will cross 200 ${whole === 1 ? "tomorrow" : `in ${whole} days`}.`;
}

// Figma: "Under 200 every month. Closest call was June at 199."
function historyLine(bills: { units: number; name: string }[]): string {
  const limit = TARIFF.protectedLimitUnits;
  const over = [...bills].reverse().find((b) => b.units > limit);
  if (over) return `${over.name} was over ${limit}, at ${over.units} units.`;
  const max = Math.max(...bills.map((b) => b.units));
  const closest = [...bills].reverse().find((b) => b.units === max) as { name: string };
  const every = max < limit ? `Under ${limit} every month.` : `At or under ${limit} every month.`;
  return `${every} Closest call was ${closest.name} at ${max}.`;
}

// No Figma frame covers a household already on unprotected rates. TARIFF.md T1: the month
// above 200 is unprotected, and so are the 6 after it.
function UnprotectedBlock({
  bills,
  crossingMonthsAgo,
  usedLine,
}: {
  bills: { units: number; month: number; name: string }[];
  crossingMonthsAgo: number;
  usedLine: string;
}) {
  const crossing = bills[bills.length - 1 - crossingMonthsAgo];
  const lastPenaltyMonth = monthName(shiftMonth(crossing.month, TARIFF.lookbackMonths));
  return (
    <StatusBlock
      tone="red"
      title={`You are on unprotected rates until the ${lastPenaltyMonth} bill.`}
    >
      <p>
        Your {crossing.name} bill was {crossing.units} units, over 200, so that bill and the next{" "}
        {countWord(TARIFF.lookbackMonths)} are charged at unprotected rates. Stay at 200 or under
        every month to get protected rates back.
      </p>
      <p className="mt-2">{usedLine}</p>
    </StatusBlock>
  );
}
