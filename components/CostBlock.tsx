import type { ReactNode } from "react";

// DESIGN.md (Layout): only the cost block gets a paper surface. The Figma frames give it a
// red stripe and the rupee figure in phase red, Archivo Narrow Bold.
// CLAUDE.md: every rupee figure is labelled as an estimate, excluding taxes and adjustments.
export default function CostBlock({
  label,
  amount,
  children,
}: {
  label: string;
  amount: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[12px] bg-paper py-6 pr-5">
      <div className="border-l-4 border-red pl-5">
        <h2 className="text-[16px] text-soft">{label}</h2>
        <p className="mt-1 font-narrow text-[50px] leading-[1.1] text-red">{amount}</p>
        <div className="mt-2 text-[14px] leading-[1.45] text-soft">{children}</div>
      </div>
    </section>
  );
}
