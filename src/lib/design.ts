/** Design tokens shared by every page of the journal. */

export const INK = "#1F1B16";
export const PAPER = "#F6F0E3";
export const PENCIL = "#5C554B";
export const RIBBON = "#A8322D";

export const MARKERS = {
  rust: "#C0583A",
  mustard: "#D9A441",
  sage: "#7C9A6E",
  teal: "#3E8A8A",
  plum: "#7A4E7A",
  rose: "#D98C8C",
  inkBlue: "#3A5A8C",
  ochre: "#B5803A",
} as const;

export type SectionId = "contents" | "log" | "shelf" | "goal" | "stats" | "tetris" | "spreads";

export type Section = {
  id: SectionId;
  tab: string;
  title: string;
  colour: string;
  /** Text colour that reads on the tab. */
  fg: string;
  /** First folio (page number) of the section's opening spread. */
  folio: number;
};

/** The book's sections in page order. Tabs before the open section sit on the left edge. */
export const SECTIONS: Section[] = [
  { id: "contents", tab: "Contents", title: "Contents", colour: MARKERS.inkBlue, fg: PAPER, folio: 1 },
  { id: "log", tab: "Log", title: "Reading log", colour: MARKERS.mustard, fg: INK, folio: 3 },
  { id: "shelf", tab: "Shelf", title: "Bookshelf", colour: MARKERS.rust, fg: INK, folio: 7 },
  { id: "goal", tab: "Goal", title: "Yearly goal", colour: MARKERS.sage, fg: INK, folio: 9 },
  { id: "stats", tab: "Stats", title: "Trackers", colour: MARKERS.teal, fg: INK, folio: 11 },
  { id: "tetris", tab: "Tetris", title: "Book Tetris", colour: MARKERS.plum, fg: PAPER, folio: 15 },
  { id: "spreads", tab: "Spreads", title: "Spreads", colour: MARKERS.rose, fg: INK, folio: 17 },
];

/** Every page the book opens to: the tabbed sections, then the settings on the inside back cover. */
export type PageId = SectionId | "settings";

/** Index into SECTIONS; the inside back cover comes after the last tab. */
export const sectionIndex = (id: PageId) => (id === "settings" ? SECTIONS.length : SECTIONS.findIndex((s) => s.id === id));

/** Default genre colour key, like the marker legend in a paper journal. */
export const GENRES: { name: string; colour: string }[] = [
  { name: "historical fiction", colour: MARKERS.rust },
  { name: "thriller", colour: MARKERS.teal },
  { name: "sci-fi", colour: MARKERS.plum },
  { name: "literary", colour: MARKERS.sage },
  { name: "fantasy", colour: MARKERS.mustard },
  { name: "romance", colour: MARKERS.rose },
  { name: "non-fiction", colour: MARKERS.inkBlue },
  { name: "mystery", colour: MARKERS.ochre },
];

export function genreColour(genre: string | null | undefined, custom?: Record<string, string>): string {
  if (!genre) return "#9A9286";
  if (custom?.[genre]) return custom[genre];
  return GENRES.find((g) => g.name === genre)?.colour ?? "#9A9286";
}

/** Dark ink or cream text, whichever reads better on a marker colour. */
export function textOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.45 ? PAPER : INK;
}

export const FORMATS = ["paper", "ebook", "audio"] as const;
export const SOURCES = ["owned", "library", "borrowed", "gift"] as const;
