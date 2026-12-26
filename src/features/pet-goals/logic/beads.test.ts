import { describe, expect, it } from 'vitest';
import { beadView, beadsAltText, latelySentence, rhythmBand } from './beads';
import type { BeadLike } from './beads';

const FRIDAY = '2026-12-25';
const SATURDAY = '2026-12-26';

describe('beadView', () => {
  it('draws done, tiny and rest the same for every schedule', () => {
    for (const kind of ['daily', 'weekdays', 'times-per-week', 'every-n-days', 'once', 'anytime'] as const) {
      const item = { schedule: { kind, weekdays: [1] } };
      expect(beadView({ day: FRIDAY, state: 'done' }, item)).toEqual({ shape: 'shell', word: 'done' });
      expect(beadView({ day: FRIDAY, state: 'tiny' }, item)).toEqual({ shape: 'tiny', word: 'tiny version' });
      expect(beadView({ day: FRIDAY, state: 'rest' }, item)).toEqual({ shape: 'blanket', word: 'resting' });
    }
  });

  it('gives a daily goal a hollow ring on an open day', () => {
    expect(beadView({ day: FRIDAY, state: 'open' }, { schedule: { kind: 'daily' } })).toEqual({ shape: 'ring', word: 'open' });
  });

  it('gives a weekday goal a ring only on its chosen days', () => {
    const item = { schedule: { kind: 'weekdays' as const, weekdays: [1, 5] } };
    expect(beadView({ day: FRIDAY, state: 'open' }, item).shape).toBe('ring');
    expect(beadView({ day: SATURDAY, state: 'open' }, item)).toEqual({ shape: 'knot', word: 'no bead' });
    expect(beadView({ day: FRIDAY, state: 'open' }, { schedule: { kind: 'weekdays' as const } }).shape).toBe('knot');
  });

  it('gives every other schedule a plain knot on an open day', () => {
    for (const kind of ['times-per-week', 'every-n-days', 'once', 'anytime'] as const) {
      expect(beadView({ day: FRIDAY, state: 'open' }, { schedule: { kind } })).toEqual({ shape: 'knot', word: 'no bead' });
    }
  });
});

describe('a young goal', () => {
  it('carries nothing on the days before it was planted, except a dive that was logged for one', () => {
    const daily = { schedule: { kind: 'daily' as const } };
    expect(beadView({ day: FRIDAY, state: 'open' }, daily, SATURDAY)).toEqual({ shape: 'none', word: 'not planted yet' });
    expect(beadView({ day: FRIDAY, state: 'rest' }, daily, SATURDAY).shape).toBe('none');
    expect(beadView({ day: FRIDAY, state: 'done' }, daily, SATURDAY).shape).toBe('shell');
    expect(beadView({ day: SATURDAY, state: 'open' }, daily, SATURDAY).shape).toBe('ring');
  });

  it('says when it was planted, and counts only the days since', () => {
    const beads: BeadLike[] = [{ day: '2026-12-24', state: 'rest' }, { day: FRIDAY, state: 'done' }, { day: SATURDAY, state: 'open' }];
    expect(beadsAltText(beads, FRIDAY)).toBe('Last 3 days: done on 1. Planted on Friday 25 December.');
    expect(beadsAltText(beads, SATURDAY)).toBe('Last 3 days: done on 1. Planted today.');
    expect(beadsAltText(beads, '2026-12-24')).toBe('Last 3 days: done on 1, resting on 1.');
    expect(beadsAltText(beads, '2026-01-01')).toBe('Last 3 days: done on 1, resting on 1.');
  });
});

describe('rhythmBand', () => {
  it('has the five bands at their boundaries', () => {
    expect(rhythmBand(0)).toEqual({ blades: 1, name: 'New water' });
    expect(rhythmBand(0.149)).toEqual({ blades: 1, name: 'New water' });
    expect(rhythmBand(0.15)).toEqual({ blades: 2, name: 'Finding the beat' });
    expect(rhythmBand(0.399)).toEqual({ blades: 2, name: 'Finding the beat' });
    expect(rhythmBand(0.4)).toEqual({ blades: 3, name: 'Steady swell' });
    expect(rhythmBand(0.649)).toEqual({ blades: 3, name: 'Steady swell' });
    expect(rhythmBand(0.65)).toEqual({ blades: 4, name: 'Strong current' });
    expect(rhythmBand(0.849)).toEqual({ blades: 4, name: 'Strong current' });
    expect(rhythmBand(0.85)).toEqual({ blades: 5, name: 'Second nature' });
    expect(rhythmBand(1)).toEqual({ blades: 5, name: 'Second nature' });
  });

  it('reads anything odd as the first band', () => {
    expect(rhythmBand(Number.NaN).blades).toBe(1);
    expect(rhythmBand(-3).blades).toBe(1);
    expect(rhythmBand(undefined as unknown as number).blades).toBe(1);
  });
});

describe('beadsAltText', () => {
  const beads = (states: BeadLike['state'][]): BeadLike[] => states.map((state, i) => ({ day: `2026-12-${String(i + 1).padStart(2, '0')}`, state }));

  it('counts done, tiny and resting days, never open ones', () => {
    const text = beadsAltText(beads(['done', 'done', 'open', 'tiny', 'rest', 'open', 'done', 'done', 'done', 'tiny', 'done', 'done', 'open', 'done']));
    expect(text).toBe('Last 14 days: done on 8, tiny on 2, resting on 1.');
    expect(text).not.toMatch(/open|3/);
  });

  it('leaves out the kinds that did not happen', () => {
    expect(beadsAltText(beads(['done', 'open', 'open']))).toBe('Last 3 days: done on 1.');
    expect(beadsAltText(beads(['rest', 'rest']))).toBe('Last 2 days: resting on 2.');
  });

  it('stays kind when the string is empty', () => {
    expect(beadsAltText(beads(['open', 'open']))).toBe('Last 2 days: the string is ready for its first bead.');
  });
});

describe('latelySentence', () => {
  it('counts dives and tiny ones', () => {
    const entries = [...Array(6).fill({}), ...Array(3).fill({ tiny: true })];
    expect(latelySentence(entries)).toBe('9 dives in the last 30 days. 3 were tiny, and counted.');
    expect(latelySentence([{}, { tiny: true }])).toBe('2 dives in the last 30 days. 1 was tiny, and counted.');
    expect(latelySentence([{}])).toBe('1 dive in the last 30 days.');
    expect(latelySentence([{ tiny: true }])).toBe('1 dive in the last 30 days. It was tiny, and counted.');
    expect(latelySentence([{ tiny: true }, { tiny: true }])).toBe('2 dives in the last 30 days. All tiny, all counted.');
  });

  it('invites when there is nothing yet', () => {
    expect(latelySentence([])).toBe('No dives yet. The first one is the nicest.');
  });
});
