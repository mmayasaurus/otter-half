import { describe, expect, it } from 'vitest';
import { EASE, describeComfort, windowFor } from './ease';
import { FAMILIES, asPrefs, botRoundSeed, gauntletSeed, liveSeed, pickGauntlet, pickSeries, readLineup, seriesPool, seriesSplash } from './lineup';
import { tapStamp } from './judge';
import { PICK_UP_MS, mergeSeries, oldHalves, roundWinner, seriesView, tally, type SeriesHalfDoc } from './series';
import { SPLASH_IDS, rulesOf } from './splashes';

describe('lineups', () => {
  it('draws one splash per family for a gauntlet, the same for the same seed', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 1000; seed++) {
      const lineup = pickGauntlet(seed);
      expect(lineup.map((id) => rulesOf(id).family).sort()).toEqual(['fingers', 'mind', 'reflex']);
      expect(pickGauntlet(seed)).toEqual(lineup);
      seen.add(lineup.join());
    }
    expect(seen.size).toBe(48);
  });
  it('files every splash under its own family', () => {
    expect(Object.values(FAMILIES).flat().sort()).toEqual([...SPLASH_IDS].sort());
    for (const [family, ids] of Object.entries(FAMILIES)) for (const id of ids) expect(rulesOf(id).family).toBe(family);
  });
  it('gives a series five splashes and never the same one twice running', () => {
    // Pools of seven and eight are for splashes to come; the function only sees ids.
    const ids = [...SPLASH_IDS, 'later-one', 'later-two'] as typeof SPLASH_IDS;
    for (let size = 2; size <= 8; size++) {
      for (let seed = 0; seed < 200; seed++) {
        const order = pickSeries(seed, ids.slice(0, size));
        expect(order).toHaveLength(5);
        for (let i = 1; i < 5; i++) expect(order[i]).not.toBe(order[i - 1]);
        expect(pickSeries(seed, [...ids.slice(0, size)].reverse())).toEqual(order);
      }
    }
  });
  it('wraps round the lineup when a washed-out round used one up', () => {
    const order = pickSeries(4, SPLASH_IDS);
    expect(seriesSplash(order, 5)).toBe(order[0]);
  });
  it('gives every splash and every restart its own seed', () => {
    const seeds = [0, 1, 2].flatMap((i) => [0, 1, 2].flatMap((n) => [gauntletSeed(7, i, n), botRoundSeed(7, i, n), liveSeed(7, 1000 + i, n)]));
    expect(new Set(seeds).size).toBe(seeds.length);
  });
  it('leaves out what either sits out, unless too little would be left', () => {
    const all = asPrefs(null);
    expect(seriesPool(all, all)).toEqual(SPLASH_IDS);
    expect(seriesPool({ ...all, sitOut: ['thumb-type'] }, { ...all, sitOut: ['heave-ho', 'thumb-type'] })).toEqual(['quick-paws', 'number-nibbles', 'shell-count', 'tide-order']);
    const tiny = { sitOut: ['quick-paws' as const], splashes: ['quick-paws' as const, 'heave-ho' as const] };
    expect(seriesPool(all, tiny)).toEqual(['quick-paws', 'heave-ho']);
    expect(seriesPool(all, { sitOut: [], splashes: [] })).toEqual(SPLASH_IDS);
  });
  it('reads prefs and lineups from the other phone with care', () => {
    expect(asPrefs({ sitOut: ['heave-ho', 'nope', 'heave-ho', 'thumb-type', 'tide-order'], splashes: 4 })).toEqual({ sitOut: ['heave-ho', 'thumb-type'], splashes: SPLASH_IDS });
    const good = { k: 'lineup', seed: 5, sid: 's', order: ['heave-ho', 'tide-order'] };
    expect(readLineup(good, 5)).toEqual(good);
    for (const bad of [null, {}, { ...good, seed: 6 }, { ...good, sid: '' }, { ...good, order: [] }, { ...good, order: ['echo-shells'] }]) {
      expect(readLineup(bad, 5)).toBeUndefined();
    }
  });
});

describe('tally', () => {
  it('ends at three wins or five played', () => {
    expect(tally(['a', 'a'])).toEqual({ a: 2, b: 0, played: 2, over: false });
    expect(tally(['a', 'a', 'a'])).toEqual({ a: 3, b: 0, played: 3, over: true, winner: 'a' });
    expect(tally(['a', 'b', 'b', 'a'])).toMatchObject({ over: false });
    expect(tally(['a', 'b', 'b', 'a', 'b'])).toEqual({ a: 2, b: 3, played: 5, over: true, winner: 'b' });
    expect(tally(['a', 'b', 'tie', 'b', 'a'])).toEqual({ a: 2, b: 2, played: 5, over: true, winner: 'tie' });
    expect(tally(['tie', 'tie', 'tie', 'tie'])).toMatchObject({ over: false });
    expect(tally(['tie', 'tie', 'tie', 'tie', 'tie'])).toEqual({ a: 0, b: 0, played: 5, over: true, winner: 'tie' });
    expect(tally(['tie', 'a', 'tie', 'tie', 'tie'])).toMatchObject({ over: true, winner: 'a' });
  });
  it('gives equal points to nobody', () => {
    expect([roundWinner(5, 4), roundWinner(4, 5), roundWinner(4, 4)]).toEqual(['a', 'b', 'tie']);
  });
});

const half = (sid: string, startedAt: number, points: number[], more: Partial<SeriesHalfDoc> = {}): SeriesHalfDoc => ({
  v: 1, rulesVersion: 1, sid, startedAt, updatedAt: startedAt + 1000, order: ['quick-paws', 'heave-ho'], comfort: 'rolling',
  rounds: Object.fromEntries(points.map((p, i) => [i, { splash: 'quick-paws' as const, points: p, raw: 0, line: '' }])), ...more,
});

describe('the two halves of a series', () => {
  it('scores only rounds both have finished', () => {
    const view = seriesView(half('s', 0, [900, 500, 700]), half('s', 10, [800, 600]), 5000, true)!;
    expect(view).toMatchObject({ a: 1, b: 1, status: 'open', startedAt: 0, updatedAt: 1010 });
    expect(view.rounds.map((r) => r.outcome)).toEqual(['a', 'b', undefined]);
  });
  it('is open for twelve hours, only as the newest, and finished as soon as one half says so', () => {
    const a = half('s', 0, [900]);
    expect(seriesView(a, undefined, 1000 + PICK_UP_MS - 1, true)?.status).toBe('open');
    expect(seriesView(a, undefined, 1000 + PICK_UP_MS, true)?.status).toBe('unfinished');
    expect(seriesView(a, undefined, 5000, false)?.status).toBe('unfinished');
    expect(seriesView(a, half('s', 0, [1], { closed: 'finished' }), 5000, false)?.status).toBe('finished');
    expect(seriesView(undefined, undefined, 0, true)).toBeUndefined();
  });
  it('lists series newest first', () => {
    const views = mergeSeries([half('old', 0, [1]), half('new', 9000, [1])], [half('old', 5, [2]), half('mid', 4000, [3])], 10_000);
    expect(views.map((v) => [v.sid, v.status])).toEqual([['new', 'open'], ['mid', 'unfinished'], ['old', 'unfinished']]);
  });
  it('clears out old halves, oldest first and ten at most', () => {
    const many = Array.from({ length: 35 }, (_, i) => half(`s${i}`, i, []));
    const gone = oldHalves(many);
    expect(gone).toHaveLength(10);
    expect(gone.map((h) => h.startedAt).sort((x, y) => x - y)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(oldHalves(many.slice(0, 20))).toEqual([]);
  });
});

describe('comfort and clock', () => {
  it('adds extra seconds only where a splash uses them', () => {
    expect(windowFor(rulesOf('number-nibbles'), EASE.calm)).toBe(25_000);
    expect(windowFor(rulesOf('number-nibbles'), EASE.choppy)).toBe(20_000);
    expect(windowFor(rulesOf('quick-paws'), EASE.calm)).toBe(22_000);
  });
  it('describes every level', () => {
    for (const level of ['calm', 'rolling', 'choppy'] as const) expect(describeComfort(level).length).toBeGreaterThan(2);
  });
  it('stamps a tap at the finger, never before the last event', () => {
    expect(tapStamp(1250.9, 1000, 0)).toBe(250);
    expect(tapStamp(900, 1000, 0)).toBe(0);
    expect(tapStamp(1100, 1000, 180)).toBe(180);
  });
});
