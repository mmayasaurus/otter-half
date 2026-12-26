import { describe, expect, it } from 'vitest';
import { NOTICE_DEFAULTS, openTurn, toMute, todayFrom } from './today';
import type { TodayHint } from './today';

const dayDiff = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const hint = (over: Partial<TodayHint> = {}): TodayHint => ({ v: 1, day: '2026-05-04', steps: 0, cap: 9, played: false, forTwo: null, ...over });
const at = (over: Partial<Parameters<typeof todayFrom>[0]> = {}) =>
  todayFrom({ hasCampaign: true, hasMyHero: true, turnLink: null, hint: hint(), today: '2026-05-04', dayDiff, hubLink: '/f/rpg-hub', ...over });

describe('todayFrom', () => {
  it('row by row', () => {
    expect(at({ hasCampaign: false })).toBeNull();
    expect(at({ hasMyHero: false })).toMatchObject({ label: 'Make a Tender for the Adventure', state: 'open', link: '/f/rpg-hub', order: 400 });
    expect(at({ turnLink: '/f/rpg-battle/r/1', hint: hint({ played: true }) })).toMatchObject({ label: 'Your half of a plan is ready', link: '/f/rpg-battle/r/1' });
    expect(at({ hint: hint({ played: true, forTwo: 'The Harbor Knot' }) })).toMatchObject({ state: 'done', label: 'Lines tended today' });
    expect(at({ hint: hint({ forTwo: 'The $& Knot', steps: 3 }) })).toMatchObject({ state: 'saved-for-partner', label: 'Saved for two: The $& Knot' });
    expect(at({ hint: hint({ steps: 2 }) })?.label).toBe('2 Steps ready');
    expect(at({ hint: hint({ steps: 1 }) })?.label).toBe('1 Step ready');
    expect(at({ hint: null })?.label).toBe('A line wants walking');
    expect(at()).toBeNull();
  });
  it('Steps arrive with the mornings, up to the cap', () => {
    expect(at({ today: '2026-05-05' })?.label).toBe('3 Steps ready');
    expect(at({ today: '2026-05-06', hint: hint({ steps: 1, played: true }) })?.label).toBe('7 Steps ready');
    expect(at({ today: '2026-06-01' })?.label).toBe('9 Steps ready');
    expect(at({ today: '2026-05-01', hint: hint({ steps: 1 }) })?.label).toBe('1 Step ready');
  });
});

describe('notices', () => {
  const n = (id: string, cls: 'turn' | 'partner' | 'app', over: object = {}) => ({ id, cls, moduleId: 'rpg-battle', ...over });
  it('mutes only unread Adventure notices of a group that is off', () => {
    const items = [n('a', 'turn'), n('b', 'partner'), n('c', 'app'), n('d', 'turn', { readAt: 5 }), n('e', 'turn', { moduleId: 'us-gifts' })];
    expect(toMute(items, NOTICE_DEFAULTS)).toEqual([]);
    expect(toMute(items, { turn: false, gifts: true, news: true })).toEqual(['a']);
    expect(toMute(items, { turn: true, gifts: false, news: false })).toEqual(['b', 'c']);
  });
  it('a turn stands until it is taken, read or not', () => {
    expect(openTurn([n('a', 'app'), n('b', 'turn', { resolvedAt: 9 }), n('c', 'turn', { readAt: 5 }), n('d', 'turn')])?.id).toBe('c');
    expect(openTurn([n('a', 'turn', { moduleId: 'word-dive' })])).toBeUndefined();
  });
});

const SOURCES = import.meta.glob<string>(['./feature.ts', './today.ts'], { query: '?raw', import: 'default', eager: true });

it('the manifest and its hooks load nothing of the Adventure', () => {
  expect(Object.keys(SOURCES)).toHaveLength(2);
  for (const src of Object.values(SOURCES)) {
    const statics = [...src.matchAll(/^import .*from '([^']+)'/gm)].map((m) => m[1]!);
    expect(statics.length).toBeGreaterThan(0);
    for (const from of statics) expect(from).toMatch(/^(@\/core\/|react$|\.\/today$)/);
  }
});
