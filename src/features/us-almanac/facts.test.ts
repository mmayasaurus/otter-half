import { describe, expect, it } from 'vitest';
import { FACTS, type FactTemplate } from './content/facts';
import { bothNames, factText, pickFact, type FactFigures } from './facts';
import { NUMBER_DEFS } from './numbers';

const figures = (patch: Partial<FactFigures> = {}): FactFigures => ({ values: {}, since: '2021-03-12', today: '2026-12-25', names: 'Robin and Sam', ...patch });
const plenty = figures({ values: Object.fromEntries(NUMBER_DEFS.map((d) => [d.key, 5000])) });
const t = (text: string, needs: FactTemplate['needs'] = 'days', min = 5): FactTemplate => ({ id: 'x', needs, min, text });

describe('the templates', () => {
  it('are sixty, each with its own id, short, and about something that is already plenty', () => {
    expect(FACTS).toHaveLength(60);
    expect(new Set(FACTS.map((f) => f.id)).size).toBe(60);
    for (const f of FACTS) {
      expect(f.text.length, f.id).toBeLessThanOrEqual(110);
      expect(f.min, f.id).toBeGreaterThanOrEqual(5);
      expect(f.id).toMatch(/^[a-z-]+$/);
      expect(f.text, f.id).not.toMatch(/\b(only|still|yet|haven't|streak|score|waiting|missed)\b/i);
    }
  });
  it('all come out whole for a couple with plenty of everything, and at their own minimum', () => {
    for (const f of FACTS) {
      expect(factText(f, plenty), f.id).not.toMatch(/[{}]|null|undefined/);
      const atMin = f.needs === 'days' ? figures({ since: '2026-01-01', today: new Date(Date.UTC(2026, 0, 1 + f.min)).toISOString().slice(0, 10) }) : figures({ values: { [f.needs]: f.min } });
      expect(factText(f, atMin), f.id).not.toBeNull();
    }
  });
});

describe('a fact', () => {
  it('fills its tokens with grouped figures', () => {
    expect(factText(t('{days} {weeks} {weekends} {moons} {hours} {minutes} {half} {double} {dozens}'), figures())).toBe('2,114 302 302 72 50,736 3,044,160 1,057 4,228 176');
    expect(factText(t('{names}: {n}', 'doodles'), figures({ values: { doodles: 1204 } }))).toBe('Robin and Sam: 1,204');
  });
  it('says nothing below its minimum, without a date, or with a token that has no meaning', () => {
    expect(factText(t('{n}', 'doodles', 10), figures({ values: { doodles: 9 } }))).toBeNull();
    expect(factText(t('{n}', 'doodles', 10), figures())).toBeNull();
    expect(factText(t('{days}'), figures({ since: undefined }))).toBeNull();
    expect(factText(t('{names}'), figures({ names: null }))).toBeNull();
    expect(factText(t('{weekends}', 'days', 1), figures({ since: '2026-12-20', today: '2026-12-26' }))).toBeNull();
    expect(factText(t('{nonsense}'), figures())).toBeNull();
  });
});

describe("today's fact", () => {
  const pick = (f: FactFigures, gone: string[] = [], space = 'raft') => pickFact(FACTS, f, new Set(gone), space);
  it('is the same on both phones and moves on with the day', () => {
    expect(pick(plenty)).toEqual(pickFact([...FACTS].reverse(), plenty, new Set(), 'raft'));
    const week = Array.from({ length: 14 }, (_, i) => pick({ ...plenty, today: `2027-01-${String(i + 1).padStart(2, '0')}` })?.id);
    expect(new Set(week).size).toBeGreaterThan(5);
  });
  it('gives way to another one when it is put away, until there are none', () => {
    const first = pick(plenty)!;
    const next = pick(plenty, [first.id])!;
    expect(next.id).not.toBe(first.id);
    expect(pick(plenty, FACTS.map((f) => f.id))).toBeNull();
    expect(pick(figures({ since: undefined }))).toBeNull();
  });
  it('names you in the order you joined', () => {
    expect(bothNames([{ name: 'Sam', joinedAt: 2 }, { name: 'Robin', joinedAt: 1 }])).toBe('Robin and Sam');
    expect(bothNames([{ name: 'Robin', joinedAt: 1 }])).toBeNull();
  });
});
