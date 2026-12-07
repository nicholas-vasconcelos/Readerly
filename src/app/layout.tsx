import type { Metadata, Viewport } from "next";
import { Caveat, EB_Garamond, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["400", "600", "700"] });
const garamond = EB_Garamond({ variable: "--font-garamond", subsets: ["latin"], style: ["normal", "italic"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "Readerly · a reading journal",
  description: "A reading journal that fills itself in. Log a book once and your shelf, goal and trackers update.",
  applicationName: "Readerly",
};

export const viewport: Viewport = {
  themeColor: "#2F4A3A",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${caveat.variable} ${garamond.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
