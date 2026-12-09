export type Format = "paper" | "ebook" | "audio";
export type Source = "owned" | "library" | "borrowed" | "gift";
export type Status = "finished" | "reading" | "dnf";

export type Book = {
  id: string;
  user_id: string;
  isbn13: string | null;
  ol_key: string | null;
  title: string;
  authors: string[];
  page_count: number | null;
  pub_year: number | null;
  cover_url: string | null;
  genres: string[];
  /** A short blurb; "" when looked up and none was found, null when not looked up yet. */
  description?: string | null;
};

export type Entry = {
  id: string;
  user_id: string;
  book_id: string;
  status: Status;
  started_at: string | null;
  finished_at: string | null;
  rating: number | null;
  /** The first of formats, kept for older clients. */
  format: Format | null;
  /** Every format the book was read in. */
  formats: Format[];
  source: Source | null;
  genre: string | null;
  colour: string | null;
  review: string | null;
  quote: string | null;
  current_page: number | null;
  is_reread: boolean;
  shelf_position: number | null;
  created_at: string;
};

/** An entry joined with its book, which is what every page draws from. */
export type Read = Entry & { book: Book };

export type Profile = {
  id: string;
  display_name: string | null;
  handle: string | null;
  is_public: boolean;
  theme: "paper" | "lamplight";
  cover_colour: string;
  genre_colours: Record<string, string>;
  paper: Paper;
};

export type Paper = "dots" | "lined" | "plain" | "kraft";

export type Goal = {
  id: string;
  user_id: string;
  year: number;
  name: string;
  target_count: number;
  count_rereads: boolean;
};

export type GoalBook = { goal_id: string; book_id: string; position: number };

/** One thing placed on a spread. x and y are in spread coordinates: the right page starts at x = 588. */
export type SpreadItem = {
  id: string;
  kind: "heading" | "note" | "sticker" | "washi" | "photo" | "tracker";
  x: number;
  y: number;
  /** Rotation in degrees. */
  r: number;
  /** Scale, 1 = natural size. */
  s: number;
  text?: string;
  sticker?: string;
  colour?: string;
  entryId?: string;
  tracker?: "shelf" | "months" | "count" | "stars";
};

export type Spread = {
  id: string;
  user_id: string;
  name: string;
  year: number | null;
  month: number | null;
  layout: { items: SpreadItem[] };
  created_at: string;
};
