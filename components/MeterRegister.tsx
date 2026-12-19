// DESIGN.md (Components): meter register with 3 to 5 wheels, gap 4, bezel padding 10,
// radius 12, 1.5 px ink stroke. The last wheel uses the red gradient, as on real meters.
// Each wheel is a 50 x 72 window over a strip of digits 0 to 9. Digit d shows when the
// strip sits at y = -72 x d, which is what the step 4 wheel roll will animate.
// Any other character (a dash on the Time of Use screen) shows as a fixed face.
const WHEEL_HEIGHT = 72;
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

function Wheel({ char, last }: { char: string; last: boolean }) {
  const digit = DIGITS.indexOf(char);
  return (
    <div
      className={`${last ? "wheel-red" : "wheel"} h-[72px] w-[50px] overflow-hidden rounded-[5px]`}
    >
      {digit === -1 ? (
        <div className="flex h-[72px] items-center justify-center font-narrow text-[50px] leading-none text-paper">
          {char}
        </div>
      ) : (
        <div style={{ transform: `translateY(${-WHEEL_HEIGHT * digit}px)` }}>
          {DIGITS.map((d) => (
            <div
              key={d}
              className="flex h-[72px] items-center justify-center font-narrow text-[50px] leading-none text-paper"
            >
              {d}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MeterRegister({ value, label }: { value: string; label: string }) {
  const chars = value.split("");
  return (
    <div
      role="img"
      aria-label={label}
      className="inline-flex gap-1 rounded-[12px] border-[1.5px] border-ink bg-bezel p-[10px]"
    >
      {chars.map((char, i) => (
        <Wheel key={i} char={char} last={i === chars.length - 1} />
      ))}
    </div>
  );
}
