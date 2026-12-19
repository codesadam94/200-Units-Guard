// DESIGN.md (Layout): buttons 52 px tall, radius 12. Primary = ink fill, paper text.
// Secondary = 1.5 px ink outline. No arrows in buttons.
const base =
  "flex h-[52px] w-full items-center justify-center rounded-[12px] px-4 text-[17px] font-semibold";

export const buttonPrimary = `${base} bg-ink text-paper`;
export const buttonSecondary = `${base} border-[1.5px] border-ink text-ink`;
