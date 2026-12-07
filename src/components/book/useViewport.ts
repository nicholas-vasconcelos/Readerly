"use client";

import { useSyncExternalStore } from "react";

type Size = { w: number; h: number };
const SERVER: Size = { w: 1440, h: 900 };
let cached: Size = SERVER;

function read(): Size {
  if (typeof window === "undefined") return SERVER;
  const w = window.innerWidth, h = window.innerHeight;
  if (w !== cached.w || h !== cached.h) cached = { w, h };
  return cached;
}

function subscribe(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}

/** Window size; under 768 px wide the book is held open to one page at a time. */
export function useViewport() {
  const size = useSyncExternalStore(subscribe, read, () => SERVER);
  return { ...size, mobile: size.w < 768, tablet: size.w >= 768 && size.w < 1280 };
}
