// Figma result frames: "Your pace" in ink and "Safe pace until <date>" in phase blue
// (DESIGN.md: blue means safe pace), each over "units a day". Numbers in Archivo Narrow Bold.
// Once the next reading is due (safePace null), there is no safe pace to show before a date
// that has passed, so the right side says the reading is due and units still count.
export default function PacePair({
  pace,
  safePace,
  safeUntil,
}: {
  pace: string;
  safePace: string | null;
  safeUntil: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <p className="text-[15px] text-soft">Your pace</p>
        <p className="font-narrow text-[44px] leading-[1.1]">{pace}</p>
        <p className="text-[15px] text-soft">units a day</p>
      </div>
      {safePace === null ? (
        <div>
          <p className="text-[15px] text-soft">Next reading</p>
          <p className="font-narrow text-[44px] leading-[1.1]">Due now</p>
          <p className="text-[15px] text-soft">units count until it is read</p>
        </div>
      ) : (
        <div>
          <p className="text-[15px] text-soft">Safe pace until {safeUntil}</p>
          <p className="font-narrow text-[44px] leading-[1.1] text-blue">{safePace}</p>
          <p className="text-[15px] text-soft">units a day</p>
        </div>
      )}
    </div>
  );
}
