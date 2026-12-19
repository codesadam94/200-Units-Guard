import { TARIFF } from "@/lib/tariff";

// DESIGN.md (Components): history bars 20 wide with a dashed red line at 200. Ink bars,
// yellow for a month at 199 or 200, red for a month over 200. Oldest bill on the left.
const CHART_HEIGHT = 70;

export default function HistoryBars({
  bills,
}: {
  bills: { units: number; letter: string; name: string }[];
}) {
  const limit = TARIFF.protectedLimitUnits;
  const top = Math.max(limit, ...bills.map((b) => b.units));
  const linePct = (limit / top) * 100;

  return (
    <div>
      <div className="relative" style={{ height: CHART_HEIGHT }}>
        <span
          className="absolute right-0 -translate-y-full pb-1 font-narrow text-[14px] text-red-text"
          style={{ bottom: `${linePct}%` }}
        >
          {limit}
        </span>
        <div
          className="absolute inset-x-0 border-t-2 border-dashed border-red"
          style={{ bottom: `${linePct}%` }}
        />
        <ul className="absolute inset-0 flex items-end justify-between">
          {bills.map((bill, i) => {
            let colour = "bg-ink";
            if (bill.units > limit) colour = "bg-red";
            else if (bill.units >= limit - 1) colour = "bg-yellow";
            return (
              <li
                key={i}
                aria-label={`${bill.name}: ${bill.units} units`}
                className={`w-5 rounded-t-[3px] ${colour}`}
                style={{ height: `${(bill.units / top) * 100}%` }}
              />
            );
          })}
        </ul>
      </div>
      <div aria-hidden="true" className="mt-2 flex justify-between text-[13px] text-soft">
        {bills.map((bill, i) => (
          <span key={i} className="w-5 text-center">
            {bill.letter}
          </span>
        ))}
      </div>
    </div>
  );
}
