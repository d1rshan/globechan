import { describe, expect, it } from 'vitest';
import { POOL } from '../src/lib/countries';
import {
  FIND_QUIZZES,
  FindQueue,
  MIN_GAP_MS,
  minGapMs,
  QUIZZES,
  checkRun,
  clearBonus,
  continuesName,
  formatClock,
  getQuiz,
  matchTyped,
  paceBonus,
  regionOf,
  scoreRun,
} from '../src/lib/quiz';

const world = getQuiz('world')!;
const europe = getQuiz('europe')!;
const ids = (q = world) => new Set(q.countries.map((c) => c.id));

describe('timed quizzes', () => {
  it('splits all 195 countries into regions, each in exactly one', () => {
    const regions = QUIZZES.filter((q) => q.id !== 'world');
    expect(regions.reduce((n, q) => n + q.countries.length, 0)).toBe(195);
    expect(new Set(regions.flatMap((q) => q.countries.map((c) => c.id))).size).toBe(195);
    expect(world.countries.length).toBe(POOL.length);
    expect(Object.fromEntries(regions.map((q) => [q.id, q.countries.length]))).toEqual({
      europe: 45,
      asia: 47,
      africa: 54,
      'north-america': 23,
      'south-america': 12,
      oceania: 14,
    });
  });

  it('puts the island and border cases where players expect them', () => {
    const r = (id: string) => regionOf(POOL.find((c) => c.id === id)!);
    expect(r('SYC')).toBe('africa');
    expect(r('MUS')).toBe('africa');
    expect(r('MDV')).toBe('asia');
    expect(r('CYP')).toBe('europe');
    expect(r('RUS')).toBe('europe');
    expect(r('TUR')).toBe('asia');
  });
});

describe('quiz scoring', () => {
  it('rewards pace per answer and never takes points away', () => {
    expect(paceBonus(0)).toBe(50);
    expect(paceBonus(8000)).toBe(18);
    expect(paceBonus(120000)).toBe(0);
    const a = [
      { id: 'FRA', t: 2000 },
      { id: 'DEU', t: 4000 },
    ];
    const s2 = scoreRun(europe, a);
    const s3 = scoreRun(europe, [...a, { id: 'ITA', t: 300000 }]);
    expect(s2.base).toBe(200);
    expect(s3.score).toBeGreaterThan(s2.score);
    expect(s2.clear).toBe(0);
  });

  it('gives a clear bonus that grows with time left', () => {
    expect(clearBonus(10, 0, 60)).toBe(500);
    expect(clearBonus(10, 60000, 60)).toBe(250);
    const sa = getQuiz('south-america')!;
    const all = sa.countries.map((c, i) => ({ id: c.id, t: (i + 1) * 3000 }));
    const s = scoreRun(sa, all);
    expect(s.found).toBe(12);
    expect(s.clear).toBe(clearBonus(12, 36000, sa.limitS));
  });

  it('formats clocks', () => {
    expect(formatClock(65300)).toBe('1:05');
    expect(formatClock(65300, true)).toBe('1:05.3');
    expect(formatClock(59960, true)).toBe('0:59.9');
  });
});

describe('run validation', () => {
  const run = [
    { id: 'FRA', t: 1500 },
    { id: 'ESP', t: 3000 },
  ];
  it('accepts a plausible run and scores it on the server side', () => {
    const r = checkRun(europe, run, 10000, 12000);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.durationMs).toBe(10000);
      expect(r.score).toEqual(scoreRun(europe, run));
    }
  });
  it('rejects what a human could not have typed', () => {
    const bad = (a: unknown, d = 10000, elapsed = 12000) => checkRun(europe, a, d, elapsed).ok;
    expect(bad('nope')).toBe(false);
    expect(bad([{ id: 'JPN', t: 1000 }])).toBe(false); // not in Europe
    expect(bad([...run, { id: 'FRA', t: 5000 }])).toBe(false); // duplicate
    expect(bad([{ id: 'FRA', t: 3000 }, { id: 'ESP', t: 2000 }])).toBe(false); // out of order
    expect(bad([{ id: 'FRA', t: 1000 }, { id: 'ESP', t: 1000 + MIN_GAP_MS - 1 }])).toBe(false); // too fast
    expect(bad([{ id: 'FRA', t: europe.limitS * 1000 + 10000 }], 0, 1e9)).toBe(false); // after the limit
    expect(bad(run, 60000, 5000)).toBe(false); // longer than the server has seen
  });
  it('rejects scripted runs that post names faster than anyone could type them', () => {
    const fast = world.countries.map((c, i) => ({ id: c.id, t: (i + 1) * 121 }));
    expect(checkRun(world, fast, 30000, 30000).ok).toBe(false);
    expect(minGapMs('GBR')).toBe(MIN_GAP_MS); // "uk"
    expect(minGapMs('FRA')).toBe(6 * 45); // "france"
    const human = world.countries.slice(0, 20).map((c, i) => ({ id: c.id, t: (i + 1) * 1500 }));
    expect(checkRun(world, human, 30000, 31000).ok).toBe(true);
  });
  it('caps the duration at the time limit', () => {
    const r = checkRun(europe, run, 1e9, 1e9);
    expect(r.ok && r.durationMs).toBe(europe.limitS * 1000);
  });
});

describe('auto-enter', () => {
  const none = new Set<string>();
  it('accepts exact names straight away', () => {
    const m = matchTyped('France', ids(), none);
    expect(m.kind === 'hit' && m.country.id === 'FRA' && !m.wait).toBe(true);
    expect(matchTyped('Fran', ids(), none).kind).toBe('none');
  });
  it('waits when the name starts another country still to name', () => {
    for (const [typed, id] of [
      ['niger', 'NER'],
      ['uk', 'GBR'],
      ['guinea', 'GIN'],
      ['dominica', 'DMA'],
    ]) {
      const m = matchTyped(typed, ids(), none);
      expect(m.kind === 'hit' && m.country.id === id && m.wait, typed).toBe(true);
    }
    const m = matchTyped('niger', ids(), new Set(['NGA']));
    expect(m.kind === 'hit' && !m.wait).toBe(true);
  });
  it('tells apart already named, outside the quiz and non-countries', () => {
    expect(matchTyped('france', ids(europe), new Set(['FRA'])).kind).toBe('already');
    expect(matchTyped('japan', ids(europe), none).kind).toBe('outside');
    expect(matchTyped('greenland', ids(), none).kind).toBe('other');
  });
  it('recognises a longer form of the name just accepted', () => {
    expect(continuesName('united states', ' of', 'USA')).toBe(true);
    expect(continuesName('us', 'a', 'USA')).toBe(true);
    expect(continuesName('us', 'ar', 'USA')).toBe(false);
    expect(continuesName('chad', 'c', 'TCD')).toBe(false);
  });
});

describe('swallowed letters', () => {
  it('knows when text starts some country name', async () => {
    const { startsAnyName } = await import('../src/lib/quiz');
    expect(startsAnyName('ar')).toBe(true);
    expect(startsAnyName(' of great britain and northern irelandp')).toBe(false);
  });
});

describe('Find It', () => {
  it('shares the region, countries and clock but uses separate boards', () => {
    expect(FIND_QUIZZES).toHaveLength(QUIZZES.length);
    for (const q of QUIZZES) {
      expect(getQuiz(`find-${q.id}`)).toEqual({ ...q, id: `find-${q.id}`, mode: 'find' });
    }
  });

  it('keeps the target on misses, cycles skips and consumes each country once', () => {
    const quiz = getQuiz('find-europe')!;
    const original = [...quiz.countries];
    const queue = new FindQueue(quiz, () => 0);
    const first = queue.target!;
    expect(first).not.toEqual(original[0]);
    expect(queue.pick(null)).toBeUndefined();
    expect(queue.pick('JPN')).toBeUndefined();
    expect(queue.pick(original[0].id)).toBeUndefined();
    expect(queue.target).toBe(first);
    queue.skip();
    expect(queue.target).not.toBe(first);
    const answers = [];
    for (let i = 1; i < original.length; i++) {
      const target = queue.target!;
      answers.push(queue.pick(target.id));
      expect(queue.pick(target.id)).toBeUndefined();
    }
    expect(queue.canSkip).toBe(false);
    queue.skip();
    expect(queue.target).toBe(first);
    answers.push(queue.pick(first.id));
    expect(queue.target).toBeUndefined();
    expect(new Set(answers)).toEqual(new Set(original));
    expect(quiz.countries).toEqual(original);
  });

  it('keeps mistakes with skipped targets and ignores sea and collected countries', () => {
    const q = getQuiz('find-south-america')!;
    const queue = new FindQueue(q);
    const first = queue.target!;
    queue.pick(null);
    queue.pick('FRA');
    queue.skip();
    expect(queue.targetMistakes).toBe(0);
    const second = queue.target!;
    queue.pick(second.id);
    queue.pick(second.id);
    for (let i = 2; i < q.countries.length; i++) queue.skip();
    expect(queue.target).toBe(first);
    expect(queue.targetMistakes).toBe(1);
    expect(queue.mistakes).toBe(1);
  });

  it('deducts 20 per wrong country up to the base value and preserves pace and clear bonuses', () => {
    const q = getQuiz('find-south-america')!;
    const clean = q.countries.map(({ id }, i) => ({ id, t: (i + 1) * 500 }));
    const run = clean.map((a, i) => ({ ...a, mistakes: i === 0 ? 1 : i === 1 ? 8 : 0 }));
    const full = scoreRun(q, clean);
    const checked = checkRun(q, run, 6000, 6000);
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(checked.score).toEqual({ ...full, penalty: 120, score: full.score - 120 });
    expect(scoreRun(q, checked.answers)).toEqual(checked.score);
  });

  it('rejects invalid mistake counts and leaves Name It scoring alone', () => {
    const q = getQuiz('find-europe')!;
    for (const mistakes of [-1, 0.5, '2', null, Infinity, NaN]) {
      expect(checkRun(q, [{ id: 'FRA', t: 1000, mistakes }], 1000, 1000).ok).toBe(false);
    }
    expect(checkRun(europe, [{ id: 'FRA', t: 1000, mistakes: 2 }], 1000, 1000).ok).toBe(false);
  });

  it('checks tap speed independently of spelling and rejects duplicates and other regions', () => {
    const quiz = getQuiz('find-europe')!;
    const tap = { id: 'FRA', t: MIN_GAP_MS };
    expect(checkRun(quiz, [tap], 1000, 1000).ok).toBe(true);
    expect(checkRun(europe, [tap], 1000, 1000).ok).toBe(false);
    expect(checkRun(quiz, [{ ...tap, t: MIN_GAP_MS - 1 }], 1000, 1000).ok).toBe(false);
    expect(checkRun(quiz, [tap, { ...tap, t: 900 }], 1000, 1000).ok).toBe(false);
    expect(checkRun(quiz, [{ ...tap, id: 'JPN' }], 1000, 1000).ok).toBe(false);
  });
});
