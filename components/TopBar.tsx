import Link from "next/link";

// DESIGN.md (Components): top bar, app name left. The app name goes Home on every screen.
// The Urdu toggle on the right arrives with the Urdu Home in build step 8.
export default function TopBar() {
  return (
    <header className="flex items-center justify-between pt-7 pb-2">
      <Link href="/" className="text-base font-semibold">
        200 Units Guard
      </Link>
    </header>
  );
}
