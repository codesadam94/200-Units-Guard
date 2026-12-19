import { TARIFF } from "@/lib/tariff";
import type { Tone } from "./StatusBlock";

// DESIGN.md (Components): cliff bar on a 0 to 250 scale, track 16 tall, used units in ink,
// the forecast as a dashed segment at 45%, a 2 px red line at 200 with "200" above it, and a
// light red zone (9%) beyond 200. The Figma frames colour the forecast by verdict: blue when
// safe, red in danger (yellow for close, by the same rule).
const SCALE_UNITS = 250;

const FORECAST_FILL: Record<Tone, string> = {
  red: "border-red bg-red/45",
  yellow: "border-yellow bg-yellow/45",
  blue: "border-blue bg-blue/45",
};
const FORECAST_TEXT: Record<Tone, string> = {
  red: "text-red-text",
  yellow: "text-yellow-text",
  blue: "text-blue",
};

function percent(units: number): number {
  return Math.min(100, Math.max(0, (units / SCALE_UNITS) * 100));
}

// showForecast is off once the next reading is due: the forecast is then only the units used
// so far, so a second label with the same number would read as a prediction (decided 20 Dec).
export default function CliffBar({
  used,
  forecast,
  tone,
  showForecast = true,
  usedLabel,
  forecastLabel,
}: {
  used: number;
  forecast: number;
  tone: Tone;
  showForecast?: boolean;
  usedLabel?: string; // the Urdu result passes its own words (app/result/strings.ts)
  forecastLabel?: string;
}) {
  const limit = TARIFF.protectedLimitUnits;
  const usedPct = percent(used);
  const forecastPct = percent(Math.max(forecast, used));
  const limitPct = percent(limit);
  // Labels sit right-aligned at the end of their segment, as in the frames. A forecast past
  // 200 is right-aligned to the end of the bar, so it never runs off the screen. When the
  // used label would run into it, the forecast label drops to its own row.
  const usedLabelStyle = usedPct > 25 ? { right: `${100 - usedPct}%` } : { left: 0 };
  const forecastLabelStyle = forecast > limit ? { right: 0 } : { right: `${100 - forecastPct}%` };
  const forecastOnOwnRow =
    showForecast && (forecast > limit ? usedPct > 55 : forecastPct - usedPct < 30);

  return (
    <div
      role="img"
      aria-label={
        showForecast
          ? `${used} units used, forecast ${forecast}, limit ${limit}`
          : `${used} units used, limit ${limit}`
      }
      className="pt-7"
    >
      <div className="relative h-4">
        <div className="absolute inset-y-[-12px] right-0 bg-red/10" style={{ left: `${limitPct}%` }} />
        <div className="absolute inset-0 rounded-full bg-rule" />
        {showForecast && (
          <div
            className={`absolute inset-y-0 rounded-r-full border-[1.5px] border-dashed ${FORECAST_FILL[tone]}`}
            style={{ left: `${usedPct}%`, width: `${forecastPct - usedPct}%` }}
          />
        )}
        <div className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: `${usedPct}%` }} />
        <div
          className="absolute inset-y-[-12px] w-[2px] -translate-x-1/2 bg-red"
          style={{ left: `${limitPct}%` }}
        />
        <span
          className="absolute -top-8 -translate-x-1/2 font-narrow text-[18px] text-red-text"
          style={{ left: `${limitPct}%` }}
        >
          {limit}
        </span>
      </div>
      <div className="relative mt-3 h-5 text-[13px] text-soft">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${percent(100)}%` }}>
          100
        </span>
      </div>
      <div className={`relative text-[13px] font-semibold ${forecastOnOwnRow ? "h-10" : "h-5"}`}>
        <span className="absolute top-0 whitespace-nowrap" style={usedLabelStyle}>
          {usedLabel ?? `${used} used`}
        </span>
        {showForecast && (
          <span
            className={`absolute whitespace-nowrap ${FORECAST_TEXT[tone]} ${forecastOnOwnRow ? "top-5" : "top-0"}`}
            style={forecastLabelStyle}
          >
            {forecastLabel ?? `${forecast} forecast`}
          </span>
        )}
      </div>
    </div>
  );
}
