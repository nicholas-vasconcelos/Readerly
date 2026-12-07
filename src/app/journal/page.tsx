import type { Metadata } from "next";
import { Suspense } from "react";
import { Journal } from "@/components/journal/Journal";

export const metadata: Metadata = { title: "Your journal · Readerly" };

export default function JournalPage() {
  return (
    <Suspense fallback={<main className="desk" style={{ position: "fixed", inset: 0 }} />}>
      <Journal />
    </Suspense>
  );
}
