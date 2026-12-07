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
};

export type Entry = {
  id: string;
  user_id: string;
  book_id: string;
  status: Status;
  started_at: string | null;
  finished_at: string | null;
  rating: number | null;
  format: Format | null;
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
