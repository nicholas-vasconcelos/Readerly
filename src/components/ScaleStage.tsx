"use client";

import type { ReactNode } from "react";
import { useViewport } from "@/components/book/useViewport";

/** Scales a fixed-size drawing to fit the window, like a page laid on the desk. */
export function ScaleStage({ width, height, mobileWidth, children, className }: { width: number; height: number; mobileWidth?: number; children: ReactNode; className?: string }) {
  const { w, h, mobile } = useViewport();
  const fitW = mobile && mobileWidth ? mobileWidth : width;
  const scale = Math.min(w / fitW, h / height);
  return (
    <div className={className} style={{ position: "absolute", left: "50%", top: "50%", width, height, transform: `translate(-50%, -50%) scale(${scale})`, transformOrigin: "center" }}>
      {children}
    </div>
  );
}
