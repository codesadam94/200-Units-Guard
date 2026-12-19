import type { Metadata } from "next";
import ManualForm from "./ManualForm";
import { rawFromQuery } from "./input";

export const metadata: Metadata = { title: "Type in your numbers · 200 Units Guard" };

// "Type it in", Figma frame "8 Type it in". "Change my numbers" on the result screen comes
// back here with the values in the URL, so the form starts filled in.
export default async function ManualPage({ searchParams }: PageProps<"/manual">) {
  return <ManualForm initial={rawFromQuery(await searchParams)} />;
}
