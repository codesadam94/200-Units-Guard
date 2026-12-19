import type { Metadata } from "next";
import { Archivo, Archivo_Narrow } from "next/font/google";
import TopBar from "@/components/TopBar";
import "./globals.css";

// DESIGN.md (Type): Archivo for all UI text.
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
});

// DESIGN.md (Type): Archivo Narrow Bold for numbers only (wheels, rupees, pace).
const archivoNarrow = Archivo_Narrow({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-archivo-narrow",
});

export const metadata: Metadata = {
  title: "200 Units Guard",
  description:
    "Snap your bijli bill. See how many units you have left before the 200-unit cliff, and what crossing it costs you.",
};

// DESIGN.md (Layout): mobile first, 24 px side padding,
// max content width 420 on desktop in a centred column.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${archivoNarrow.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-enamel font-sans text-ink">
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col px-6">
          <TopBar />
          {children}
        </div>
      </body>
    </html>
  );
}
