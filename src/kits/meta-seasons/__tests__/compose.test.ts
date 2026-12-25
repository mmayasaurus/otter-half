import { describe, expect, it } from 'vitest';
import { type AlmanacInputs, computeAlmanac, entriesBetween, lineOfTheDay } from '../calendar/compose';
import { DAY_LINES, SEASON_TURNS } from '../content/lines';
import { PREP_IDEAS } from '../content/prep';
import { RAFT_DAY_QUESTIONS, RAFT_YEAR_QUESTIONS } from '../content/questions';
import { ALMANAC_TAGS, isAlmanacTag, SEASON_MOODS } from '../content/tags';
import { TIDES } from '../content/tides';
import type { PackDef, YourDay } from '../types';

const base: AlmanacInputs = { hemisphere: 'north', names: 'nature', pairedDay: null, yourDays: [], packs: [] };
const your = (over: Partial<YourDay> = {}): YourDay => ({ id: 'y1', label: 'The day we met', month: 1, day: 9, kind: 'custom', ...over });

describe('computeAlmanac', () => {
  it('merges season, weekend, tide and moon tags', () => {
    // 2028-01-08: a winter Saturday inside First Slides; the nearest full moon is 12 January, so use the new one below
    const slides = computeAlmanac('2027-01-08', base); // Friday of First Slides, on Dark-Water Nights
    expect(slides.events).toEqual(['season.winter', 'tide.first-slides', 'moon.new']);
    expect(slides.strongTags).toEqual(['dark-sky', 'low-low', 'new-moon', 'slides', 'small-tide', 'snow']);
    expect(slides.tags).toEqual([
      'cozy', 'dark-sky', 'long-nights', 'low-low', 'new-moon', 'slides', 'small-tide', 'snow', 'storm', 'winter',
    ]);
    expect(slides.headline?.id).toBe('tide.first-slides');
  });

  it('is exact for a winter Saturday inside First Slides on a full moon', () => {
    // search for the first such date so the expectation is not tied to a hand-picked year
    let day = '';
    for (let y = 2027; y < 2060 && !day; y++) {
      const e = entriesBetween(`${y}-01-01`, `${y}-01-31`, base);
      const tide = e.find((x) => x.id === 'tide.first-slides')!;
      const sat = `${tide.start.slice(0, 8)}${String(Number(tide.start.slice(8)) + 1).padStart(2, '0')}`;
      if (computeAlmanac(sat, base).moon === 'full') day = sat;
    }
    const now = computeAlmanac(day, base);
    expect(now.tags).toEqual([
      'cozy', 'full-moon', 'long-nights', 'low-low', 'moonlight', 'slides', 'small-tide', 'snow', 'storm', 'weekend', 'winter',
    ]);
    expect(now.strongTags).toEqual(['full-moon', 'low-low', 'moonlight', 'slides', 'small-tide', 'snow']);
    expect(now.headline?.kind).toBe('tide');
  });

  it('puts Your Day before Raft Day before the tide', () => {
    const inputs: AlmanacInputs = { ...base, pairedDay: '2026-12-09', yourDays: [your({ year: 2022 })] };
    const now = computeAlmanac('2027-01-09', inputs);
    expect(now.raftDay).toBe(true);
    expect(now.raftDayNumber).toBe(1);
    expect(now.headline).toMatchObject({ id: 'yours.y1', line: '5 years' });
    expect(now.events).toEqual(['season.winter', 'tide.first-slides', 'raft-day', 'yours.y1']);
    expect(now.strongTags).toContain('celebration');
    expect(computeAlmanac('2027-01-09', { ...inputs, yourDays: [] }).headline?.id).toBe('raft-day');
    expect(computeAlmanac('2027-12-09', inputs).tags).toContain('raft-year');
    expect(computeAlmanac('2027-01-09', inputs).tags).not.toContain('raft-year');
  });

  it('lets a season lead only on its first day', () => {
    expect(computeAlmanac('2027-03-01', base).headline).toMatchObject({ id: 'season.spring', kind: 'season' });
    expect(computeAlmanac('2027-03-02', base).headline).toBeNull();
    expect(computeAlmanac('2027-06-01', { ...base, names: 'cove' }).seasonName).toBe('Longlight');
  });

  it('includes enabled packs between Raft Day and the tide', () => {
    const pack: PackDef = {
      id: 'demo', title: 'Demo', events: [{
        id: 'kite', title: 'Kite Day', icon: '🪁', tags: ['pack', 'wind'],
        on: (y) => ({ start: `${y}-01-09`, end: `${y}-01-09` }),
      }],
    };
    const now = computeAlmanac('2027-01-09', { ...base, packs: [pack] });
    expect(now.headline?.id).toBe('pack.demo.kite');
    expect(now.events.at(-1)).toBe('pack.demo.kite');
    expect(now.strongTags).toContain('wind');
  });

  it('flips with the hemisphere', () => {
    const south = computeAlmanac('2027-01-16', { ...base, hemisphere: 'south' });
    expect(south.season).toBe('summer');
    expect(south.events).toContain('tide.falling-stars');
    expect(south.tags).not.toContain('snow');
  });
});

describe('entriesBetween', () => {
  const inputs: AlmanacInputs = { ...base, pairedDay: '2026-12-06', yourDays: [your({ month: 2, day: 29 })] };
  const year = entriesBetween('2027-01-01', '2027-12-31', inputs);
  it('lists a whole year in order', () => {
    const kinds = (k: string) => year.filter((e) => e.kind === k).length;
    expect(kinds('tide')).toBe(8);
    expect(kinds('raft-day')).toBe(12);
    expect(kinds('your-day')).toBe(1);
    expect(kinds('season')).toBe(5);
    for (let i = 1; i < year.length; i++) expect(year[i].start >= year[i - 1].start).toBe(true);
    expect(year.find((e) => e.kind === 'your-day')?.start).toBe('2027-02-28');
  });
  it('includes what only overlaps an edge', () => {
    const e = entriesBetween('2027-01-10', '2027-01-10', inputs).map((x) => x.id);
    expect(e).toEqual(['season.winter', 'tide.first-slides']);
    expect(entriesBetween('2027-02-01', '2027-01-01', inputs)).toEqual([]);
  });
  it('agrees with computeAlmanac on every day', () => {
    for (const e of year) {
      if (e.start < '2027-01-01' || e.start > '2027-12-31') continue;
      expect(computeAlmanac(e.start, inputs).events, e.id).toContain(e.id);
    }
  });
});

describe('the line of the day', () => {
  it('prefers tide, then a season turn, then the moon, then the season', () => {
    const line = (day: string, moon = true) => lineOfTheDay(computeAlmanac(day, base), { moon });
    expect(line('2027-01-08')).toBe(TIDES[0].lines[0]);
    expect(SEASON_TURNS.spring.map((l) => l.replace('{season}', 'Spring'))).toContain(line('2027-03-01'));
    expect(DAY_LINES.filter((l) => l.when === 'moon.full').map((l) => l.text)).toContain(line('2026-12-25'));
    expect(DAY_LINES.filter((l) => l.when === 'winter').map((l) => l.text)).toContain(line('2026-12-25', false));
    expect(line('2026-12-28')).toBe(line('2026-12-28'));
  });
});

describe('content', () => {
  it('has the promised amounts, all different', () => {
    expect(ALMANAC_TAGS).toHaveLength(44);
    expect(new Set(ALMANAC_TAGS).size).toBe(44);
    expect(RAFT_DAY_QUESTIONS).toHaveLength(24);
    expect(RAFT_YEAR_QUESTIONS).toHaveLength(4);
    expect(DAY_LINES).toHaveLength(36);
    expect(Object.values(PREP_IDEAS).map((l) => l.length)).toEqual([10, 10, 10]);
    expect(Object.values(SEASON_TURNS).flat()).toHaveLength(8);
    const all = [
      ...RAFT_DAY_QUESTIONS.map((q) => q.text), ...RAFT_YEAR_QUESTIONS.map((q) => q.text), ...DAY_LINES.map((l) => l.text),
      ...Object.values(PREP_IDEAS).flat(), ...TIDES.flatMap((t) => [...t.lines, t.theme, t.gift.blurb, t.feedLine]),
    ];
    expect(new Set(all).size).toBe(all.length);
  });
  it('only uses tags from the vocabulary', () => {
    for (const t of TIDES) for (const tag of t.tags) expect(isAlmanacTag(tag), tag).toBe(true);
    for (const tag of Object.values(SEASON_MOODS).flat()) expect(isAlmanacTag(tag), tag).toBe(true);
    for (let m = 1; m <= 12; m++) {
      const now = computeAlmanac(`2027-${String(m).padStart(2, '0')}-09`, { ...base, pairedDay: '2026-01-09', yourDays: [your()] });
      for (const tag of now.tags) expect(isAlmanacTag(tag), tag).toBe(true);
    }
    expect(isAlmanacTag('sparkle')).toBe(false);
  });
});
