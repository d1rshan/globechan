/** Shapes of the API's JSON responses, shared by the Worker and the browser. */
import type { QuizId, RunScore } from './quiz';
import type { LearnDay, LearnSkill, LearnState, LearnTiles, PassportEntry } from './learn';
import type { DayRecord, RoundResult } from './scoring';

export interface Me {
  /** Null right after the first sign-in, until a username is picked. */
  username: string | null;
  /** Public profile picture URL, if any. */
  avatar: string | null;
  /** Personal best run per quiz (no rank: ranking needs the whole leaderboard). */
  bests: Partial<Record<QuizId, Omit<BoardEntry, 'rank' | 'username' | 'avatar'>>>;
  /** Friend requests waiting for this player (the account button's dot). */
  requests: number;
  /** The player's own staff role (docs/admin.md); null for everyone else. */
  role: StaffRole | null;
  /** True while an owner is impersonating this player (the "stop" banner). */
  impersonating: boolean;
}

export interface BoardEntry {
  rank: number;
  username: string;
  avatar: string | null;
  score: number;
  found: number;
  total: number;
  durationMs: number;
  /** When the run finished, ms since epoch. */
  at: number;
}

/** Everyone, or just you and your friends. */
export type Scope = 'global' | 'friends';

export interface Board {
  quiz: QuizId;
  scope: Scope;
  /**
   * Ranked within the scope: among friends, rank 1 is the best of you and your friends.
   * Global: one page (50), in order; friends: the whole circle.
   */
  entries: BoardEntry[];
  /**
   * The signed-in player's own best, even when it is below the top entries. `rank` is within
   * the scope; `globalRank` (friends scope only) is their rank among everyone.
   */
  me: (BoardEntry & { globalRank?: number }) | null;
  /** Players with a run in this scope. */
  players: number;
  /** Global only: pass as `cursor` for the next page; null on the last page (and always among friends). */
  next: string | null;
}

export interface StartedRun {
  runId: string;
  order?: string[];
}

export interface FinishedRun extends RunScore {
  durationMs: number;
  /** Set when the run went on the leaderboard (signed-in player). */
  saved: boolean;
  rank: number | null;
  /** True when this run beat the player's previous best for this quiz. */
  newBest: boolean;
}

/** GET /api/daily: the signed-in player's finished daily games, oldest first. */
export interface DailyDays {
  days: DayRecord[];
}

/** GET /api/learn: the signed-in player's learn records and day rows (POST /api/learn/merge returns it too). */
export type LearnData = LearnState;

// --- friends ---------------------------------------------------------------------

/** How a pair of players looks to the viewer. A declined request looks like 'none' to both. */
export type FriendState = 'none' | 'outgoing' | 'incoming' | 'friends';
export type FriendAction = 'request' | 'cancel' | 'accept' | 'decline' | 'remove';

export interface Person {
  username: string;
  avatar: string | null;
}

/** GET /api/friends */
export interface FriendsList {
  friends: Person[];
  incoming: Person[];
  outgoing: Person[];
}

/** GET /api/friends/search?q= */
export interface UserSearch {
  users: (Person & { state: FriendState })[];
}

// --- profiles ----------------------------------------------------------------------

export interface ProfileDay {
  date: string;
  number: number;
  total: number;
}

export interface DailySkill {
  /** Share of name rounds got on the first try, 0–1. */
  firstTryRate: number | null;
  /** Median km off on find rounds (0 = inside). */
  medianKm: number | null;
  /** Mean seconds per round. */
  avgSeconds: number | null;
}

export interface ProfileRun {
  /** Finish time, ms since epoch. */
  at: number;
  score: number;
  found: number;
  total: number;
  durationMs: number;
}

export interface ProfileQuiz {
  quiz: QuizId;
  best: ProfileRun;
  /** Global rank of the best run, among `players`. */
  rank: number;
  players: number;
  /** Every finished run (the most recent PROFILE_RUNS), oldest first. */
  runs: ProfileRun[];
  /** Best score among the older runs left out of `runs`, so the PB line starts right; null when none were. */
  pbBefore: number | null;
  runCount: number;
}

/** GET /api/profile/:username */
export interface Profile {
  username: string;
  avatar: string | null;
  /** When the account was made, ms since epoch. */
  since: number;
  /** The viewer's relationship to this player: 'self' on your own profile, null signed out. */
  relation: FriendState | 'self' | null;
  learn: ProfileLearn;
  daily: { days: ProfileDay[]; skill: DailySkill };
  quizzes: ProfileQuiz[];
}

/** A profile's Learn section (docs/learn.md#profile). Levels are as of the request. */
export interface ProfileLearn {
  /** Every day with learning, oldest first. */
  days: LearnDay[];
  /** Every country met; the rest of the passport is filled in by the page. */
  countries: PassportEntry[];
  tiles: LearnTiles;
  skill: LearnSkill;
}

/** A round on a profile. `countryId`/`guessId` are null while the puzzle may still be live and the viewer hasn't played it. */
export type ProfileRound = Omit<RoundResult, 'countryId'> & { countryId: string | null };

/** GET /api/profile/:username/day/:date */
export interface ProfileDayDetail extends Omit<DayRecord, 'rounds'> {
  rounds: ProfileRound[];
  /** Country names held back (spoilers). */
  hidden: boolean;
}

// --- admin -------------------------------------------------------------------------

/** Roles with powers: `owner` can ban and impersonate, `admin` only sees the list. */
export type StaffRole = 'owner' | 'admin';

/** One account on the admin dashboard. Only owners and admins ever get these. */
export interface AdminUser {
  id: string;
  /** Null while the player is still picking one. */
  username: string | null;
  /** Provider name and email. */
  name: string;
  email: string;
  avatar: string | null;
  /** Sign-up time, ms since epoch. */
  createdAt: number;
  /** ISO 3166-1 alpha-2 code from the last sign-in, or null. */
  country: string | null;
  role: StaffRole | null;
  banned: boolean;
  banReason: string | null;
}

/** GET /api/admin/users?q=&offset= */
export interface AdminUsers {
  users: AdminUser[];
  /** Matching accounts, across every page. */
  total: number;
  /** Pass as `offset` for the next page; null on the last page. */
  next: number | null;
  /** The viewer's role: only an owner gets ban and impersonate buttons. */
  viewer: StaffRole;
}

export interface ApiError {
  error: string;
}
