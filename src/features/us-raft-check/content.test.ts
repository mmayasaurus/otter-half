import { describe, expect, it } from 'vitest';
import {
  BIGGER_THAN_AN_APP, CALM_COPY, CLOSING_LINES, FEELING_GROUPS, LISTENER_LINES, NEVER_SAY, SMALL_PLANS, STEP_HELP, STEP_TITLES, WEEK_CARDS, WELL_NUDGES,
} from './content';
import { MAX } from './logic/half';

const words = FEELING_GROUPS.flatMap((g) => g.words);
const all = [
  ...Object.values(STEP_HELP), ...Object.values(STEP_TITLES), ...WELL_NUDGES, ...words, ...WEEK_CARDS, ...SMALL_PLANS.map((p) => p.text),
  ...CLOSING_LINES.map((l) => l.text), ...LISTENER_LINES, ...CALM_COPY,
];

describe('content', () => {
  it('has the quantities of the spec, with no repeats', () => {
    const counts = { help: Object.keys(STEP_HELP), well: WELL_NUDGES, words, cards: WEEK_CARDS, plans: SMALL_PLANS.map((p) => p.text), closing: CLOSING_LINES.map((l) => l.text), listener: LISTENER_LINES };
    expect(Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v.length]))).toEqual({ help: 6, well: 24, words: 24, cards: 12, plans: 36, closing: 12, listener: 8 });
    for (const list of Object.values(counts)) expect(new Set(list.map((s) => s.toLowerCase())).size).toBe(list.length);
    expect(CLOSING_LINES.filter((l) => l.calm)).toHaveLength(4);
    expect(FEELING_GROUPS.map((g) => g.words.length)).toEqual([6, 6, 6, 6]);
    expect(SMALL_PLANS.filter((p) => p.apart === 'ok').length).toBeGreaterThanOrEqual(12);
  });
  it('fits where it goes', () => {
    for (const s of [...WELL_NUDGES, ...WEEK_CARDS, ...CLOSING_LINES.map((l) => l.text), ...LISTENER_LINES]) expect(s.length, s).toBeLessThanOrEqual(70);
    for (const p of SMALL_PLANS) expect(p.text.length, p.text).toBeLessThanOrEqual(Math.min(50, MAX.plan));
  });
  it('never uses the words the spec rules out', () => {
    for (const s of all) for (const no of NEVER_SAY) expect(s.toLowerCase(), s).not.toContain(no);
  });
  it('keeps calm copy calm', () => {
    for (const s of [...CALM_COPY, ...words]) expect(s).not.toContain('!');
    expect(CALM_COPY).toContain(BIGGER_THAN_AN_APP);
  });
});
