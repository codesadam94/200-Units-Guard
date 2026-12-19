import MeterRegister from "@/components/MeterRegister";

// Shown at once while the result is worked out on the server (CLAUDE.md build step 9).
// The register holds at 199, the number the result screen rolls from.
export default function ResultLoading() {
  return (
    <main className="flex flex-1 flex-col" aria-busy="true">
      <div className="mt-[52px]">
        <MeterRegister value="199" label="Working out your units" />
      </div>
      <p role="status" className="mt-4 text-[17px] font-semibold">
        Working out your units
      </p>
    </main>
  );
}
