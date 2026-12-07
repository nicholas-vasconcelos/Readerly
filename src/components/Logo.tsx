/** The Readerly "C1" mark: an open book on the green journal, with section tabs and a red ribbon. */

type Variant = "paper" | "lamplight" | "gold";

const COLOURS: Record<Variant, { stroke: string; page: string; tabs: [string, string, string]; ribbon: string }> = {
  paper: { stroke: "#1F1B16", page: "#F6F0E3", tabs: ["#3A5A8C", "#D9A441", "#C0583A"], ribbon: "#A8322D" },
  lamplight: { stroke: "#E9C98A", page: "#2A251E", tabs: ["#3A5A8C", "#D9A441", "#C0583A"], ribbon: "#C2443D" },
  gold: { stroke: "#C9A75A", page: "#2F4A3A", tabs: ["#C9A75A", "#2F4A3A", "#2F4A3A"], ribbon: "#A8322D" },
};

export function LogoMark({ size = 40, variant = "paper", title }: { size?: number; variant?: Variant; title?: string }) {
  const c = COLOURS[variant];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d="M5 35 V82 C26 78 40 79 50 86 C60 79 74 78 95 82 V35 Z" fill="#2F4A3A" stroke={c.stroke} strokeWidth="2.6" strokeLinejoin="round" />
      <rect x="86" y="33" width="11" height="9" rx="2.5" fill={c.tabs[0]} stroke={c.stroke} strokeWidth="1.8" />
      <rect x="86" y="44" width="11" height="9" rx="2.5" fill={c.tabs[1]} stroke={c.stroke} strokeWidth="1.8" />
      <rect x="86" y="55" width="11" height="9" rx="2.5" fill={c.tabs[2]} stroke={c.stroke} strokeWidth="1.8" />
      <path d="M9 31 V77 C26 73 40 74 50 81 C60 74 74 73 91 77 V31 Z" fill={c.page} stroke={c.stroke} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M50 30 C40 24 26 23 12 27 V73 C26 69 40 70 50 77 Z" fill={c.page} stroke={c.stroke} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M50 30 C60 24 74 23 88 27 V73 C74 69 60 70 50 77 Z" fill={c.page} stroke={c.stroke} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M19 38 C27 35 35 36 43 39 M19 47 C27 44 35 45 43 48 M19 56 C25 54 30 54 35 56" fill="none" stroke={c.stroke} strokeWidth="1.8" strokeLinecap="round" opacity=".4" />
      <path d="M57 39 C65 36 73 35 81 37 M57 48 C65 45 73 44 81 46" fill="none" stroke={c.stroke} strokeWidth="1.8" strokeLinecap="round" opacity=".4" />
      <path d="M47 78 h6 v18 l-3 -4.5 l-3 4.5 z" fill={c.ribbon} />
    </svg>
  );
}
