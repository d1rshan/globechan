/**
 * Learn mode's browser storage, `globechan:learn` (docs/learn.md#storage): a guest's
 * progress, a signed-in player's cached progress and the answers not yet sent to the
 * server, the session in play, and the menu's choices.
 */
import type { QuizId } from './blitz';
import { emptyState, type LearnAnswer, type LearnMode, type LearnState, type Turn } from './learn';

const KEY = 'globechan:learn';

/** The session in play, so a reload (or coming back within RESUME_MS) carries on. */
export interface LearnSession {
  /** Whose session (null = guest). */
  player: string | null;
  region: QuizId;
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
  /** Sent with the guest's merge and kept until it's answered, so a retry isn't added twice. */
  guestMergeId: string | null;
  /** The signed-in player's progress as last known, and their answers the server doesn't have yet. */
  account: (LearnState & { player: string; pending: LearnAnswer[] }) | null;
  session: LearnSession | null;
  prefs: { region: QuizId; mode: LearnMode; hideTimer: boolean };
}

/** A session with no activity for this long is over: the next visit starts from the menu. */
export const RESUME_MS = 30 * 60_000;
/** Only the last rounds matter to the picker. */
const HISTORY_KEEP = 12;

const fresh = (): LearnSave => ({
  version: 1,
  guest: emptyState(),
  guestMergeId: null,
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
