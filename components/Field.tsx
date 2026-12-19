import type { InputHTMLAttributes } from "react";

// DESIGN.md (Components): input field with the label above, a paper box with a 1 px rule
// border, and a 2 px ink border when focused. Errors sit under their own field.
export const inputClass =
  "w-full rounded-[12px] border border-rule bg-paper px-4 text-[17px] text-ink focus:border-2 focus:border-ink aria-[invalid=true]:border-2 aria-[invalid=true]:border-red-text";

export default function Field({
  id,
  label,
  error,
  hint,
  ...input
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string; // a short help line under the field, read out with it
} & InputHTMLAttributes<HTMLInputElement>) {
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={id} className="block text-[14px] text-soft">
        {label}
      </label>
      <input
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`mt-2 h-[46px] ${inputClass}`}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[14px] text-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-[14px] text-red-text">
          {error}
        </p>
      )}
    </div>
  );
}
