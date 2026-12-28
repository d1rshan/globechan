import { describe, expect, it } from 'vitest';
import { checkFlagRun, FlagDeck, longerFlagName, shuffleFlags } from '../src/lib/flag-quiz';
import { getCountry } from '../src/lib/countries';
import { FLAG_QUIZZES, QUIZZES, getQuiz } from '../src/lib/quiz';

const quiz = getQuiz('flag-africa')!;
const order = ['NER', 'NGA', ...quiz.countries.map(c => c.id).filter(id => id !== 'NER' && id !== 'NGA')];
const guess = (guess: string, t: number) => ({ guess, t });
const check = (events: unknown, duration = 6000, elapsed = 10000) => checkFlagRun(quiz, order, events, duration, elapsed);

describe('Flag It', () => {
  it('keeps every ranked board on the corresponding full pool and time limit', () => {
    for (const [i, flag] of FLAG_QUIZZES.entries()) {
      expect(flag.id).toBe(`flag-${QUIZZES[i].id}`);
      expect(flag.countries).toEqual(QUIZZES[i].countries);
      expect(flag.limitS).toBe(QUIZZES[i].limitS);
      expect(Number.isNaN(flag.view.altitude)).toBe(true);
      expect(new Set(shuffleFlags(flag, () => 0)).size).toBe(flag.countries.length);
    }
  });

  it('waits at a full name that could grow into another country', () => {
    expect(longerFlagName('Niger', getCountry('NER'))).toBe(true);
    expect(longerFlagName('Nigeria', getCountry('NGA'))).toBe(false);
    expect(longerFlagName('Dominica', getCountry('DMA'))).toBe(true);
  });

  it('accepts an alias and scores the first flag, including only actual wrong names', () => {
    const events = [guess('Federal Republic of Nigeria', 1500), guess('Niger', 2000), guess('Nigeria', 3000)];
    expect(check(events)).toMatchObject({
      ok: true,
      answers: [{ id: 'NER', t: 2000, mistakes: 1 }, { id: 'NGA', t: 3000 }],
      score: { found: 2, penalty: 20 },
    });
  });

  it('keeps mistakes with a skipped flag and only moves it to the back', () => {
    const deck = new FlagDeck(quiz, order);
    expect(deck.guess('Nigeria', 500)?.kind).toBe('wrong');
    expect(deck.skip()).toBe(true);
    expect(deck.prompt?.id).toBe('NGA');
    for (let i = 1; i < order.length; i++) {
      expect(deck.guess(deck.prompt!.name, 1000 + 500 * i)?.kind).toBe('correct');
    }
    expect(deck.canSkip).toBe(false);
    expect(deck.skip()).toBe(false);
    expect(deck.guess('Niger', 31000)).toMatchObject({ answer: { id: 'NER', mistakes: 1 } });
  });

  it('can score a different flag only after a verified skip', () => {
    expect(check([guess('Nigeria', 1000)])).toMatchObject({ ok: true, answers: [] });
    expect(check([{ skip: true, t: 500 }, guess('Nigeria', 1000)])).toMatchObject({
      ok: true, answers: [{ id: 'NGA', t: 1000 }],
    });
    expect(check([guess('Niger', 1000), guess('Niger', 2000)])).toMatchObject({
      ok: true, answers: [{ id: 'NER', t: 1000 }],
    });
  });

  it.each([
    [null],
    [[{ id: 'NER', t: 500 }]],
    [[{ guess: 'Niger', t: 500, mistakes: 0 }]],
    [[{ skip: true, guess: 'Niger', t: 500 }]],
    [[guess('Nig', 500)]],
    [[guess('Republic of the Niger', 220)]],
    [[guess('Niger', 999), { skip: true, t: 1001 }]],
    [[guess('Niger', 800), guess('Nigeria', 700)]],
    [[guess('Niger', 7000)]],
    [[guess('Niger', 0.5)]],
  ])('rejects malformed, fabricated, or impossibly timed events %j', (events) => {
    expect(check(events)).toMatchObject({ ok: false });
  });

  it('rejects time longer than the server clock and an inflated duration', () => {
    expect(check([guess('Niger', 1500)], 6000, 6500)).toMatchObject({ ok: false });
    expect(check([guess('Niger', 1500)], Infinity)).toMatchObject({ ok: false });
  });

  it('rejects a skip at the last prompt and events after the clear', () => {
    const small = { ...quiz, countries: [getCountry('NER')] };
    expect(checkFlagRun(small, ['NER'], [{ skip: true, t: 500 }], 500, 4000)).toMatchObject({ ok: false });
    expect(checkFlagRun(small, ['NER'], [guess('Niger', 500), guess('Nigeria', 1000)], 1000, 4000))
      .toMatchObject({ ok: false });
    expect(checkFlagRun(small, ['NER'], [guess('Niger', 500)], 500, 4000))
      .toMatchObject({ ok: true, score: { found: 1, clear: 50 } });
  });
});
