/** The fountain pen lying on the desk beside the book. Clicking it opens Quick add. */
export function PenSvg({ width = 44, height = 260 }: { width?: number; height?: number }) {
  return (
    <svg aria-hidden="true" width={width} height={height} viewBox="0 0 44 260">
      <rect x="9" y="0" width="26" height="200" rx="13" fill="#1F3A2E" />
      <rect x="9" y="196" width="26" height="12" fill="#C9A75A" />
      <rect x="11" y="208" width="22" height="22" rx="3" fill="#2A2522" />
      <path d="M11 230 L22 260 L33 230 Z" fill="#C9A75A" />
      <path d="M22 236 V254" stroke="#7A5A28" strokeWidth="1.5" />
      <rect x="18" y="16" width="7" height="130" rx="3.5" fill="#C9A75A" />
    </svg>
  );
}
