/** Flag It uses one deck in both the local game and the server's replay. */
import { ALIAS_INDEX, answerKey, checkAnswer, type CountryMeta } from './countries';
import { MIN_GAP_MS, MIN_MS_PER_CHAR, checkRun, type Quiz, type RunAnswer, type RunCheck } from './quiz';

export const FLAG_COUNTDOWN_MS = 2750;
export const FLAG_MAX_TEXT = 100;
// Room for ordinary network latency and the handoff from the countdown to the input.
const FLAG_CLOCK_SLACK_MS = 1000;
export type FlagEvent = { t: number; guess: string } | { t: number; skip: true };

export function flagGap(guess?: string): number {
  return guess ? Math.max(MIN_GAP_MS, answerKey(guess).length * MIN_MS_PER_CHAR) : MIN_GAP_MS;
}

export function shuffleFlags(quiz: Quiz, randomIndex: (length: number) => number): string[] {
  const ids = quiz.countries.map(c => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function longerFlagName(text: string, country: CountryMeta): boolean {
  const key = answerKey(text);
  for (const [alias, candidate] of ALIAS_INDEX) {
    if (candidate.id !== country.id && alias.startsWith(key) && alias.length > key.length) return true;
  }
  return false;
}

type GuessResult = { kind: 'wrong'; country: CountryMeta } | { kind: 'correct'; answer: RunAnswer; country: CountryMeta };

export class FlagDeck {
  private readonly remaining: CountryMeta[];
  private readonly misses = new Map<string, number>();

  constructor(quiz: Quiz, order: readonly string[]) {
    const byId = new Map(quiz.countries.map(c => [c.id, c]));
    if (order.length !== byId.size || new Set(order).size !== order.length || order.some(id => !byId.has(id))) {
      throw new Error('Invalid flag order');
    }
    this.remaining = order.map(id => byId.get(id)!);
  }

  get prompt(): CountryMeta | undefined { return this.remaining[0]; }
  get following(): CountryMeta | undefined { return this.remaining[1]; }
  get canSkip(): boolean { return this.remaining.length > 1; }
  get targetMistakes(): number { return this.misses.get(this.prompt?.id ?? '') ?? 0; }

  skip(): boolean {
    if (!this.canSkip) return false;
    this.remaining.push(this.remaining.shift()!);
    return true;
  }

  guess(text: string, t: number): GuessResult | null {
    const match = checkAnswer(text);
    const prompt = this.prompt;
    if (!prompt || match.kind === 'none') return null;
    const mistakes = this.misses.get(prompt.id) ?? 0;
    if (match.country.id !== prompt.id) {
      this.misses.set(prompt.id, mistakes + 1);
      return { kind: 'wrong', country: match.country };
    }
    this.remaining.shift();
    this.misses.delete(prompt.id);
    return { kind: 'correct', answer: { id: prompt.id, t, ...(mistakes ? { mistakes } : {}) }, country: prompt };
  }
}

/** Replay guesses against the stored order. The client submits neither country ids nor mistake counts. */
export function checkFlagRun(quiz: Quiz, order: readonly string[], raw: unknown, duration: unknown, elapsed: number): RunCheck {
  const reject = (reason: string): RunCheck => ({ ok: false, reason });
  const limit = quiz.limitS * 1000;
  if (!Array.isArray(raw) || raw.length > Math.floor(limit / MIN_GAP_MS)) return reject('bad flag events');
  if (typeof duration !== 'number' || !Number.isInteger(duration) || duration < 0 || duration > limit) {
    return reject('bad duration');
  }
  if (duration > elapsed - FLAG_COUNTDOWN_MS + FLAG_CLOCK_SLACK_MS) return reject('run is longer than it has been running');

  const deck = new FlagDeck(quiz, order);
  const answers: RunAnswer[] = [];
  let previous = 0;
  for (const value of raw) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 2) {
      return reject('bad flag event');
    }
    const { t, guess, skip } = value as { t?: unknown; guess?: unknown; skip?: unknown };
    if (typeof t !== 'number' || !Number.isInteger(t) || t > duration || t - previous < MIN_GAP_MS) {
      return reject('bad event time');
    }
    if (!deck.prompt) return reject('event after clear');
    if (skip === true && guess === undefined) {
      if (!deck.skip()) return reject('cannot skip the last flag');
    } else if (typeof guess === 'string' && guess.length <= FLAG_MAX_TEXT && skip === undefined) {
      if (t - previous < flagGap(guess)) return reject('guess too fast');
      const result = deck.guess(guess, t);
      if (!result) return reject('unknown guess');
      if (result.kind === 'correct') answers.push(result.answer);
    } else return reject('bad flag event');
    previous = t;
  }
  if (!deck.prompt && duration !== previous) return reject('bad clear time');
  return checkRun(quiz, answers, duration, elapsed);
}
