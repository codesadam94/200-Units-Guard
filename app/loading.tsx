import MeterRegister from "@/components/MeterRegister";

// Shown at once while a server-rendered screen (the form, a result) is on its way, so a tap
// always answers (CLAUDE.md build step 9, loading states). The register holds at 199.
export default function Loading() {
  return (
    <main className="flex flex-1 flex-col" aria-busy="true">
      <div className="mt-12">
        <MeterRegister value="199" label="Loading" />
      </div>
      <p role="status" className="mt-4 text-[17px] font-semibold">
        One moment
      </p>
    </main>
  );
}
