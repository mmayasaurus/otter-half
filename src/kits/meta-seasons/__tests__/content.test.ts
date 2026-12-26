// Copy, amounts and the small decisions of the slots.
import { describe, expect, it } from 'vitest';
import { lintCopy } from '@/core/copy';
import { rewards } from '@/core/rewards';
import { type Candidate, recapCandidates } from '../blocks/RecapSource';
import { entriesBetween } from '../calendar/compose';
import { layoutTrail, trailPath, windowStart } from '../components/PathTrail';
import { LINES_BY, SEASON_TURNS } from '../content/lines';
import { PATH_KEY_AMOUNTS, PATHS } from '../content/paths';
import { PREP_IDEAS } from '../content/prep';
import { RAFT_DAY_QUESTIONS, RAFT_YEAR_QUESTIONS } from '../content/questions';
import { TIDES } from '../content/tides';
import { createCore, type Snap } from '../core';
import { memoryServer } from '../dev/memory';
import { ports } from '../ports';
import { homeCardPlan } from '../slots';
import { S } from '../strings';
import type { AlmanacEntry, YourDay } from '../types';
import { haulOf, haulWords, rewardWords } from '../words';

describe('copy', () => {
  it('passes the house lint, notices as nudges', () => {
    const notices = Object.fromEntries(Object.entries(S).filter(([k]) => k.startsWith('notice.')));
    const rest = Object.fromEntries(Object.entries(S).filter(([k]) => !k.startsWith('notice.')));
    expect(lintCopy(notices, { nudge: true })).toEqual([]);
    expect(lintCopy(rest)).toEqual([]);
  });
  it('holds for the longer content too', () => {
    const all: Record<string, string> = {};
    const put = (k: string, lines: readonly string[]) => lines.forEach((l, i) => (all[`${k}.${i}`] = l));
    Object.entries(LINES_BY).forEach(([k, v]) => put(`lines.${k}`, v));
    Object.entries(SEASON_TURNS).forEach(([k, v]) => put(`turn.${k}`, v));
    Object.entries(PREP_IDEAS).forEach(([k, v]) => put(`prep.${k}`, v));
    put('questions', [...RAFT_DAY_QUESTIONS, ...RAFT_YEAR_QUESTIONS].map((q) => q.text));
    for (const t of TIDES) put(t.id, [...t.lines, t.feedLine, t.gift.blurb]);
    for (const p of PATHS) put(p.id, [p.blurb, p.finishLine, ...p.steps.flatMap((s) => (s.blurb ? [s.blurb] : []))]);
    expect(lintCopy(all)).toEqual([]);
  });
});

describe('amounts', () => {
  it('match what the economy pays for the same key', () => {
    for (const p of PATHS) {
      for (const s of p.steps) {
        if (!s.key) continue;
        const { shells, pearls } = rewards.preview(s.key);
        expect([p.id, s.n, shells, pearls]).toEqual([p.id, s.n, s.reward.shells ?? 0, s.reward.pearls ?? 0]);
      }
    }
    for (const [key, a] of Object.entries(PATH_KEY_AMOUNTS)) {
      const seen = rewards.preview(key as `milestone.${string}`);
      expect([key, seen.shells, seen.pearls]).toEqual([key, a.shells ?? 0, a.pearls ?? 0]);
    }
  });
  it('are put into words', () => {
    const [one, , , four, , , seven] = PATHS[3].steps;
    expect(rewardWords(one)).toBe('10 Shells for each of you');
    expect(rewardWords(four)).toBe('Frost Fern Pane');
    expect(haulWords(haulOf([one, four, seven]))).toBe('Frost Fern Pane, 10 Shells for each of you, 1 Pearl');
  });
});

describe('the home card', () => {
  const day: YourDay = { id: 'x', label: 'X', month: 1, day: 1, kind: 'custom' };
  const entry = (kind: AlmanacEntry['kind']): AlmanacEntry => ({ id: kind, kind, title: kind, icon: '', start: '2027-01-01', end: '2027-01-01', tags: [] });
  const plan = (o: { open: boolean; walked?: boolean; gift?: boolean; headline?: AlmanacEntry['kind']; yours?: boolean }) =>
    homeCardPlan({
      now: { headline: o.headline ? entry(o.headline) : null, yourDays: o.yours ? [day] : [] },
      paths: { open: o.open, allWalked: o.walked ?? false, progress: Object.fromEntries(PATHS.map((p) => [p.id, { claimable: o.gift ? [1] : [] }])) },
      tideGifts: [],
    } as unknown as Snap);
  it('follows the bands', () => {
    expect(plan({ open: true })).toEqual({ card: 'path', priority: 45 });
    expect(plan({ open: true, headline: 'tide' })).toEqual({ card: 'path', priority: 55 });
    expect(plan({ open: true, gift: true, headline: 'tide' })).toEqual({ card: 'path', priority: 65 });
    expect(plan({ open: true, gift: true, headline: 'your-day', yours: true })).toEqual({ card: 'path', priority: 92 });
    expect(plan({ open: true, walked: true })).toBeNull();
    expect(plan({ open: true, walked: true, headline: 'moon' })).toEqual({ card: 'path', priority: 55 });
    expect(plan({ open: false })).toBeNull();
    expect(plan({ open: false, headline: 'raft-day' })).toBeNull();
    expect(plan({ open: false, headline: 'moon' })).toEqual({ card: 'calendar', priority: 55 });
    expect(plan({ open: false, headline: 'your-day', yours: true })).toEqual({ card: 'calendar', priority: 92 });
  });
});

describe('what the recap may suggest', () => {
  it('names the days ahead, never a day that is being prepared in private', () => {
    const yourDays: YourDay[] = [
      { id: 'ours', label: 'Our day', month: 1, day: 13, kind: 'anniversary', honours: 'both' },
      { id: 'hers', label: 'Her birthday', month: 1, day: 10, kind: 'birthday', honours: 'mb' },
      { id: 'late', label: 'Later', month: 1, day: 30, kind: 'custom' },
    ];
    const inputs = { hemisphere: 'north' as const, names: 'nature' as const, pairedDay: null, yourDays, packs: [] };
    const progress = Object.fromEntries(PATHS.map((p) => [p.id, { claimable: p.id === 'greenwater' ? [4, 5] : [] }]));
    const got: Candidate[] = recapCandidates(
      { today: '2027-01-06', yourDays, paths: { active: PATHS[3], progress } } as unknown as Snap, (from, to) => entriesBetween(from, to, inputs),
    );
    expect(got.map((c) => [c.cls, c.ref, c.link])).toEqual([
      ['day', 'day:tide.first-slides:2027-01-08', '/almanac/tide/tide.first-slides'],
      ['day', 'day:yours.ours:2027-01-13', '/almanac/days/ours'],
      ['season-step', 'season-step:greenwater.4', '/almanac/paths'],
    ]);
    expect(got[1].vars).toEqual({ label: 'Our day', weekday: 'Wednesday' });
    expect(got[2].vars).toEqual({ path: 'Greenwater' }); // the recap's sentence says "path" itself
  });
});

describe('the trail', () => {
  it('keeps every stone apart and inside at 296 px', () => {
    const { points, height } = layoutTrail(296);
    expect(points).toHaveLength(28);
    for (const [i, p] of points.entries()) {
      expect(p.x).toBeGreaterThanOrEqual(30);
      expect(p.x).toBeLessThanOrEqual(266);
      expect(p.y).toBeLessThan(height - 30);
      for (const q of points.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(56);
    }
    expect(trailPath(points, 0, 20)).toBe('');
    expect(trailPath(points, 28, 20).match(/C/g)).toHaveLength(27);
  });
  it('centres the window on the next step', () => {
    expect(windowStart(0, 7)).toBe(1);
    expect(windowStart(11, 7)).toBe(9);
    expect(windowStart(28, 7)).toBe(22);
  });
});

it('answers before anything has loaded', () => {
  const core = createCore(memoryServer({ members: [] }).phone('nobody'), ports);
  expect(core.snap().ready).toBe(false);
  expect(core.almanac('2027-01-04').events[0]).toMatch(/^season\./);
});
