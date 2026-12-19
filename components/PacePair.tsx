// Figma result frames: "Your pace" in ink and "Safe pace until <date>" in phase blue
// (DESIGN.md: blue means safe pace), each over "units a day". Numbers in Archivo Narrow Bold.
// Once the next reading is due (safePace null), there is no safe pace to show before a date
// that has passed, so the right side says the reading is due and units still count.
// The Urdu result passes its own words in `text` (app/result/strings.ts).
export type PaceText = {
  pace: string;
  perDay: string;
  safeUntil: (date: string) => string;
  nextReading: string;
  dueNow: string;
  countsUntilReadShort: string;
};

const ENGLISH: PaceText = {
  pace: "Your pace",
  perDay: "units a day",
  safeUntil: (date) => `Safe pace until ${date}`,
  nextReading: "Next reading",
  dueNow: "Due now",
  countsUntilReadShort: "units count until it is read",
};

export default function PacePair({
  pace,
  safePace,
  safeUntil,
  text = ENGLISH,
}: {
  pace: string;
  safePace: string | null;
  safeUntil: string;
  text?: PaceText;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <p className="text-[15px] text-soft">{text.pace}</p>
        <p className="font-narrow text-[44px] leading-[1.1]">{pace}</p>
        <p className="text-[15px] text-soft">{text.perDay}</p>
      </div>
      {safePace === null ? (
        <div>
          <p className="text-[15px] text-soft">{text.nextReading}</p>
          <p className="font-narrow text-[44px] leading-[1.1]">{text.dueNow}</p>
          <p className="text-[15px] text-soft">{text.countsUntilReadShort}</p>
        </div>
      ) : (
        <div>
          <p className="text-[15px] text-soft">{text.safeUntil(safeUntil)}</p>
          <p className="font-narrow text-[44px] leading-[1.1] text-blue">{safePace}</p>
          <p className="text-[15px] text-soft">{text.perDay}</p>
        </div>
      )}
    </div>
  );
}
