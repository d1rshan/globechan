/**
 * Learn mode's browser storage, `globechan:learn` (docs/learn.md#storage): a guest's
 * progress, a signed-in player's cached progress and the answers not yet sent to the
 * server, the session in play, and the menu's choices.
 */
import type { RegionQuizId } from './quiz';
import { emptyState, type LearnAnswer, type LearnMode, type LearnState, type Turn } from './learn';

const KEY = 'globechan:learn';

/** The session in play, so a reload (or coming back within RESUME_MS) carries on. */
export interface LearnSession {
  /** Whose session (null = guest). */
  player: string | null;
  region: RegionQuizId;
  mode: LearnMode;
  startedAt: number;
  /** Last activity, ms since epoch: after RESUME_MS without any, the session is over. */
  lastAt: number;
  /** Active time so far (docs/learn.md#timer). */
  activeMs: number;
  /** Rounds played, oldest first (only the last few matter for picking). */
  history: Turn[];
  rounds: number;
  correct: number;
  /** For the summary: countries met, unlocked, stamped and gold this session; level changes. */
  met: string[];
  unlocked: string[];
  stamped: string[];
  gold: string[];
  ups: { id: string; skill: 'name' | 'find'; level: string }[];
  drops: { id: string; skill: 'name' | 'find'; level: string }[];
  /** The round on screen, so a reload asks it again. */
  current: { id: string; skill: 'name' | 'find'; isNew: boolean } | null;
}

export interface LearnSave {
  version: 1;
  /** A guest's progress. Merged into the account on sign-in, then cleared. */
  guest: LearnState;
  /**
   * Guest progress sent to be merged into an account, kept as it was sent until the server
   * answers. A retry sends the same snapshot and id (the server adds an id once); guest
   * progress made meanwhile stays in `guest` and goes later under its own id.
   */
  guestMerge: GuestMerge | null;
  /** The signed-in player's progress as last known, and their answers the server doesn't have yet. */
  account: LearnAccount | null;
  session: LearnSession | null;
  prefs: { region: RegionQuizId; mode: LearnMode; hideTimer: boolean };
}

export type LearnAccount = LearnState & { player: string; pending: LearnAnswer[] };
export interface GuestMerge {
  id: string;
  state: LearnState;
}

/** A session with no activity for this long is over: the next visit starts from the menu. */
export const RESUME_MS = 30 * 60_000;
/** Only the last rounds matter to the picker. */
const HISTORY_KEEP = 12;

const fresh = (): LearnSave => ({
  version: 1,
  guest: emptyState(),
  guestMerge: null,
  account: null,
  session: null,
  prefs: { region: 'world', mode: 'mix', hideTimer: false },
});

export function loadLearn(): LearnSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw) as LearnSave;
    if (d?.version !== 1 || !d.guest?.records) return fresh();
    return { ...fresh(), ...d, prefs: { ...fresh().prefs, ...d.prefs } };
  } catch {
    return fresh();
  }
}

export function saveLearn(d: LearnSave): void {
  if (d.session) d.session.history = d.session.history.slice(-HISTORY_KEEP);
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* private mode or full: the game still runs, it just won't remember */
  }
}

/** The session to carry on, if it's this player's and recent enough. */
export function resumable(d: LearnSave, player: string | null, now: number): LearnSession | null {
  const s = d.session;
  // A guest's session carries on into the account they just signed in to (signing in reloads
  // the page, and their answers were merged into it); another player's never does.
  return s && (s.player === player || s.player === null) && now - s.lastAt < RESUME_MS ? s : null;
}

/**
 * The guest merge to send next: one already sent but not answered (as it was), else the
 * guest's progress, moved out of `guest` into a new merge under `newId`. Null when none.
 */
export function nextGuestMerge(d: LearnSave, newId: () => string): GuestMerge | null {
  if (d.guestMerge) return d.guestMerge;
  if (!Object.keys(d.guest.records).length && !Object.keys(d.guest.days).length) return null;
  d.guestMerge = { id: newId(), state: d.guest };
  d.guest = emptyState();
  return d.guestMerge;
}

/** The server has merge `id`: forget it. */
export function guestMergeDone(d: LearnSave, id: string): void {
  if (d.guestMerge?.id === id) d.guestMerge = null;
}

/**
 * The account entry with the progress in play. Only records and days come from `progress`:
 * `pending` belongs to the entry itself, since a sync swaps in a new (shorter) array.
 */
export function withProgress(acc: LearnAccount, progress: LearnState, player: string): LearnAccount {
  return { ...acc, records: progress.records, days: progress.days, player };
}

/**
 * Puts the progress in play back into the save: the account's (`player` a name), the guest's
 * (null), or nothing while it's undefined. Before the first load picks whose progress is in
 * play, the game holds an empty placeholder, and saving that as the guest's would wipe it.
 */
export function storeProgress(d: LearnSave, player: string | null | undefined, progress: LearnState): void {
  if (player === undefined) return;
  if (player && d.account) d.account = withProgress(d.account, progress, player);
  else if (!player) d.guest = progress;
}
