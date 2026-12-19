// Figma result frames: "Your pace" in ink and "Safe pace until <date>" in phase blue
// (DESIGN.md: blue means safe pace), each over "units a day". Numbers in Archivo Narrow Bold.
export default function PacePair({
  pace,
  safePace,
  safeUntil,
}: {
  pace: string;
  safePace: string;
  safeUntil: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <p className="text-[15px] text-soft">Your pace</p>
        <p className="font-narrow text-[44px] leading-[1.1]">{pace}</p>
        <p className="text-[15px] text-soft">units a day</p>
      </div>
      <div>
        <p className="text-[15px] text-soft">Safe pace until {safeUntil}</p>
        <p className="font-narrow text-[44px] leading-[1.1] text-blue">{safePace}</p>
        <p className="text-[15px] text-soft">units a day</p>
      </div>
    </div>
  );
}
