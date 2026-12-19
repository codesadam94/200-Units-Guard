// CLAUDE.md wording rules: show the tariff source and date in the footer, label
// figures as estimates, and never claim to be official or linked to any DISCO,
// NEPRA or PITC. Source and date match TARIFF.md T1 (TARIFF_SOURCE, TARIFF_CHECKED).
export default function Footer() {
  return (
    <footer className="mt-auto border-t border-rule py-6 text-xs leading-[1.45] text-soft">
      <p>Rates: S.R.O. 279(I)/2026, IESCO tariff guide.</p>
      <p>Checked 16 Dec 2026.</p>
      <p>All figures are estimates, excluding taxes and adjustments.</p>
      <p>Not affiliated with NEPRA, PITC or any DISCO.</p>
    </footer>
  );
}
