"use client";

import { useLayoutEffect, useRef } from "react";

// DESIGN.md (Components): meter register with 3 to 5 wheels, gap 4, bezel padding 10,
// radius 12, 1.5 px ink stroke. The last wheel uses the red gradient, as on real meters.
// Each wheel is a 50 x 72 window over a strip of digits 0 to 9. Digit d shows when the
// strip sits at y = -72 x d. A dash shows as a fixed bar (Time of Use screen).
//
// DESIGN.md (Motion): with rollFrom, the wheels roll from that number (199) to the value in
// 800 ms, ease-out. Wheels that start and end on the same digit stay still. The server
// renders the final value, so the number is right without JavaScript, and the roll is
// skipped when the user asks for reduced motion.
const WHEEL_HEIGHT = 72;
const ROLL = "transform 800ms ease-out";
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

function offset(char: string): string {
  return `translateY(${-WHEEL_HEIGHT * DIGITS.indexOf(char)}px)`;
}

export default function MeterRegister({
  value,
  label,
  rollFrom,
}: {
  value: string;
  label: string;
  rollFrom?: string;
}) {
  const strips = useRef<(HTMLDivElement | null)[]>([]);
  const chars = value.split("");

  // Runs after hydration and before the first paint: put each strip at its start digit
  // with no transition, force the browser to take that position, then let it roll.
  useLayoutEffect(() => {
    if (!rollFrom || rollFrom.length !== value.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pairs = strips.current
      .map((el, i) => ({ el, from: rollFrom[i], to: value[i] }))
      .filter(({ el, from, to }) => el && DIGITS.includes(from) && DIGITS.includes(to));
    for (const { el, from } of pairs) {
      el!.style.transition = "none";
      el!.style.transform = offset(from);
    }
    void pairs[0]?.el?.getBoundingClientRect();
    for (const { el, to } of pairs) {
      el!.style.transition = ROLL;
      el!.style.transform = offset(to);
    }
  }, [value, rollFrom]);

  return (
    // A meter reads left to right, also on the Urdu (right-to-left) screen.
    <div
      role="img"
      aria-label={label}
      dir="ltr"
      className="inline-flex gap-1 rounded-[12px] border-[1.5px] border-ink bg-bezel p-[10px]"
    >
      {chars.map((char, i) => (
        <div
          key={i}
          aria-hidden="true"
          // Frame 4: on the dash register every wheel is dark, so only a digit gets the red wheel.
          className={`${i === chars.length - 1 && DIGITS.includes(char) ? "wheel-red" : "wheel"} h-[72px] w-[50px] overflow-hidden rounded-[5px]`}
        >
          {DIGITS.includes(char) ? (
            <div
              ref={(el) => {
                strips.current[i] = el;
              }}
              data-wheel-strip
              style={{ transform: offset(char) }}
            >
              {DIGITS.map((d) => (
                <div
                  key={d}
                  className="flex h-[72px] items-center justify-center font-narrow text-[50px] leading-none text-paper"
                >
                  {d}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-[72px] items-center justify-center">
              <span className="block h-[6px] w-[24px] rounded-[1px] bg-paper" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
