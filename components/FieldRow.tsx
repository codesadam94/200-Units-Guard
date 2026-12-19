import type { Ref } from "react";

// DESIGN.md (Components): field row, label left in soft, value right in ink SemiBold, 1 px
// rule underneath. On "Check what we read" every row is a button that opens the Fix sheet.
// A missing value says "Add" in yellow (DESIGN.md: yellow means it needs attention).
export default function FieldRow({
  label,
  value,
  onClick,
  ref,
}: {
  label: string;
  value: string;
  onClick?: () => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  const missing = value === "";
  const content = (
    <>
      <span className="text-[16px] text-soft">{label}</span>
      <span
        className={`text-right text-[16px] font-semibold ${missing ? "text-yellow-text" : "text-ink"}`}
      >
        {missing ? "Add" : value}
      </span>
    </>
  );
  const rowClass = "flex min-h-[50px] w-full items-center justify-between gap-4 border-b border-rule py-3";
  if (!onClick) return <div className={rowClass}>{content}</div>;
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${missing ? "missing, add it" : value}`}
      className={`${rowClass} text-left`}
    >
      {content}
    </button>
  );
}
