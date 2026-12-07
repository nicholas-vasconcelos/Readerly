import { Suspense } from "react";
import type { Metadata } from "next";
import { PublicShelf } from "@/components/PublicShelf";

export const metadata: Metadata = {
  title: "A reader's shelf · Readerly",
  description: "A shelf of books read this year, shared from a Readerly journal.",
  // Shared by link; kept out of search results.
  robots: { index: false, follow: false },
};

export default function ShelfPage() {
  return (
    <Suspense fallback={<main className="desk" style={{ position: "fixed", inset: 0 }} />}>
      <PublicShelf />
    </Suspense>
  );
}
