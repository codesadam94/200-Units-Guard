import type { Metadata } from "next";
import CheckFlow from "./CheckFlow";

export const metadata: Metadata = { title: "Check what we read · 200 Units Guard" };

// "Snap my bill" leads here: take a photo, /api/read reads it (build step 5), then the
// values show on "Check what we read" (Figma frame 3) for the user to confirm or fix.
export default function CheckPage() {
  return <CheckFlow />;
}
