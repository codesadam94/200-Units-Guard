import { TARIFF } from "@/lib/tariff";
import { dayMonthYear } from "./format";

// CLAUDE.md wording rules: show the tariff source and date in the footer, label figures
// as estimates, and never claim to be official or linked to any DISCO, NEPRA or PITC.
// Wording follows the Figma Home and Result frames. Source and date come from TARIFF.
export default function Footer() {
  return (
    <footer className="pt-6 pb-8 text-xs leading-[1.45] text-soft">
      <p>
        Rates from {TARIFF.source}, checked {dayMonthYear(TARIFF.checked)}. Estimates
        exclude taxes and adjustments. Not affiliated with NEPRA, PITC or any DISCO.
      </p>
    </footer>
  );
}
