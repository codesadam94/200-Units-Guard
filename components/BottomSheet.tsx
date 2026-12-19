"use client";

import { useEffect, useRef, useState, type HTMLInputTypeAttribute } from "react";
import { inputClass } from "./Field";
import { buttonPrimary, buttonSecondary } from "./buttons";

// DESIGN.md (Components): bottom sheet, paper, 20 px top corners, grabber bar, title, one
// input, Save and Cancel. Figma frames "10 Fix a value" and "11 Fix today's reading".
// DESIGN.md (Motion): it slides up from the bottom in 300 ms (globals.css, .sheet-up).
// Escape or a tap outside cancels.
export default function BottomSheet({
  title,
  label,
  hint,
  initial,
  inputMode,
  type = "text",
  onSave,
  onCancel,
}: {
  title: string;
  label: string;
  hint: string;
  initial: string;
  inputMode?: "text" | "decimal" | "numeric";
  type?: HTMLInputTypeAttribute;
  onSave: (value: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div aria-hidden="true" className="absolute inset-0 bg-ink/40" onClick={onCancel} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="sheet-up relative w-full max-w-[420px] rounded-t-[20px] bg-paper px-6 pt-3 pb-8"
      >
        <div aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-rule" />
        <h2 id="sheet-title" className="mt-4 text-[26px] font-bold leading-[1.15]">
          {title}
        </h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSave(value);
          }}
        >
          <label htmlFor="sheet-input" className="mt-4 block text-[14px] text-soft">
            {label}
          </label>
          <input
            id="sheet-input"
            ref={input}
            type={type}
            inputMode={inputMode}
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className={`mt-2 h-[46px] ${inputClass}`}
          />
          <p className="mt-3 text-[15px] leading-[1.45] text-soft">{hint}</p>
          <div className="mt-6 flex flex-col gap-[10px]">
            <button type="submit" className={buttonPrimary}>
              Save
            </button>
            <button type="button" onClick={onCancel} className={buttonSecondary}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
