import type { ReactNode } from "react";

// DESIGN.md (Layout): status blocks use a 4 px phase stripe on the left, full height. The
// stripe uses the start side, so the Urdu (right-to-left) result has it on the right.
// Colour carries meaning, but the words always say the same thing (DESIGN.md, Accessibility).
export type Tone = "red" | "yellow" | "blue";

const STRIPE: Record<Tone, string> = {
  red: "border-red",
  yellow: "border-yellow",
  blue: "border-blue",
};

export default function StatusBlock({
  tone,
  title,
  titleSize = "large",
  children,
}: {
  tone: Tone;
  title: string;
  titleSize?: "large" | "small";
  children: ReactNode;
}) {
  return (
    <section className={`border-s-4 ps-4 ${STRIPE[tone]}`}>
      <h2
        className={
          titleSize === "large"
            ? "text-[26px] font-bold leading-[1.15] tracking-[-0.01em]"
            : "text-[17px] font-semibold leading-[1.3]"
        }
      >
        {title}
      </h2>
      <div className="mt-2 text-[15px] leading-[1.45] text-soft">{children}</div>
    </section>
  );
}
