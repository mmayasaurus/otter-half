import { describe, expect, it } from 'vitest';
import { YARN_KINDS as ENGINE_KINDS } from '@/kits/rpg-engine';
import type { MemberId } from '@/kits/rpg-engine';
import { lintCopy } from '@/core/copy';
import { CLIENT_V, COLLECTION_KEYS, DOC_CAP, DOC_V, FRAY_ID, ROUTE_WAIT_MS } from './constants';
import { createPlayedMarks, PLAYED_KEY } from './device';
import { NewerThanMe, RpgError } from './errors';
import { TEAPOTS, TEAPOT_HOPS, TEAPOT_V } from './fixtures/migration-demo/teapots';
import { isTogether, togetherGate } from './gate';
import { isValid } from './guards';
import { createLinks } from './links';
import { migrate, migrateWith } from './migrations';
import { FEED_LINE_MAX, NOTICE_BODY_MAX, NOTICE_TITLE_MAX } from './moments';
import { effectiveTuning, frayBuild } from './party';
import { resolveRoute } from './route';
import type { RouteInput } from './route';
import { runXp } from './runs';
import { sealCtx } from './sealCtx';
import { sealView } from './seals';
import { accrue, offPathPct, stepCost } from './steps';
import { STRINGS, t } from './strings';
import { slimReceipt } from './sync';
import { contentPort, heroBuild, testContent } from './testing';
import type { ReceiptDoc, SealDoc, StepsDoc } from './types';
import { cleanYarnData, YARN_COUNTED, YARN_KINDS } from './yarnKinds';

const FROZEN = import.meta.glob<Record<string, unknown>>('./fixtures/v1/*.json', { eager: true, import: 'default' });
const SOURCES = import.meta.glob<string>('./*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
const bytes = (v: unknown): number => new TextEncoder().encode(JSON.stringify(v)).length;

describe('documents', () => {
  it('has two or more frozen documents of each kind, and all of them still open', () => {
    expect(Object.keys(FROZEN).map((p) => p.replace(/^.*\/|\.json$/g, '')).sort()).toEqual([...COLLECTION_KEYS].sort());
    for (const key of COLLECTION_KEYS) {
      const docs = Object.entries(FROZEN[`./fixtures/v1/${key}.json`]!);
      expect(docs.length, key).toBeGreaterThanOrEqual(2);
      for (const [id, doc] of docs) {
        const now = migrate<{ v: number }>(key, doc);
        expect(now.v).toBe(DOC_V[key]);
        expect(isValid[key](now), `${key}/${id}`).toBe(true);
        expect(bytes(now), `${key}/${id}`).toBeLessThanOrEqual(DOC_CAP[key]);
        expect(isValid[key]({ v: 1 }), key).toBe(false);
        expect(() => migrate(key, { ...(doc as object), v: DOC_V[key] + 1 })).toThrow(NewerThanMe);
      }
    }
  });

  it('migrates hop by hop without touching the original', () => {
    const one = Object.freeze({ ...TEAPOTS.v1 });
    expect(migrateWith(TEAPOT_HOPS, TEAPOT_V, one, 'teapot')).toEqual(TEAPOTS.v3);
    expect(migrateWith(TEAPOT_HOPS, 2, one, 'teapot')).toEqual(TEAPOTS.v2);
    expect(migrateWith(TEAPOT_HOPS, TEAPOT_V, TEAPOTS.v2, 'teapot')).toEqual(TEAPOTS.v3);
    expect(migrateWith(TEAPOT_HOPS, TEAPOT_V, TEAPOTS.v3, 'teapot')).toBe(TEAPOTS.v3);
    expect(() => migrateWith(TEAPOT_HOPS.slice(0, 1), TEAPOT_V, one, 'teapot')).toThrow(RpgError);
    for (const bad of [null, undefined, 'x', [], {}, { v: 0 }, { v: 1.5 }, { v: '1' }]) {
      expect(() => migrateWith(TEAPOT_HOPS, TEAPOT_V, bad, 'teapot')).toThrow(RpgError);
    }
  });

  it('shrinks an old receipt to its key', () => {
    const r = Object.values(FROZEN['./fixtures/v1/receipts.json']!).find((d) => (d as ReceiptDoc).kind === 'run' && !(d as ReceiptDoc).slim) as ReceiptDoc;
    expect(slimReceipt(r)).toEqual({ v: 1, key: r.key, kind: 'run', at: r.at, slim: true });
    expect(isValid.receipts(slimReceipt(r))).toBe(true);
  });
});

describe('Steps', () => {
  const days: Record<string, number> = { mon: 0, tue: 1, wed: 2, fri: 4 };
  const diff = (a: string, b: string): number => days[b]! - days[a]!;
  const at = (banked: number): StepsDoc => ({ v: 1, memberId: 'm', banked, day: 'mon', spent: 0 });
  it.each([[1, 'wed', 9, 7], [8, 'tue', 9, 9], [9, 'fri', 21, 21], [15, 'tue', 9, 15], [4, 'mon', 9, 4], [0, 'tue', 9, 3]] as const)(
    'has %i and comes back on %s with a cap of %i: %i', (banked, day, cap, now) => {
      expect(accrue(at(banked), 'm', day, cap, diff).banked).toBe(now);
    },
  );
  it('starts with a day of them, and never goes backwards when a clock does', () => {
    expect(accrue(undefined, 'm', 'mon', 9, diff)).toMatchObject({ banked: 3, day: 'mon' });
    const doc = { ...at(5), day: 'wed' };
    expect(accrue(doc, 'm', 'mon', 9, diff)).toBe(doc);
  });
  it('costs one alone and nothing in every other case', () => {
    const alone = { partnerHere: false, together: false, far: false, paid: false };
    expect(stepCost(alone)).toBe(1);
    for (const k of Object.keys(alone)) expect(stepCost({ ...alone, [k]: true }), k).toBe(0);
    expect([0, 5, 6, 7].map(offPathPct)).toEqual([100, 100, 50, 50]);
    expect([runXp(10, true, 100), runXp(10, false, 100), runXp(10, false, 50), runXp(10, true, 50)]).toEqual([12, 10, 5, 6]);
  });
});

describe('forks', () => {
  const now = 1_000_000_000;
  const base: RouteInput = {
    fork: ['x', 'y'], mine: 'x', me: 'm-a', partner: 'm-b', lastWonBy: null, coin: (): MemberId => 'm-b',
    forkSince: now, now, waitsForPartner: true, partnerOnline: true,
  };
  it.each<[string, Partial<RouteInput>, ReturnType<typeof resolveRoute>]>([
    ['one way only', { fork: ['x'] }, { nodeId: 'x', decidedBy: 'only' }],
    ['the same pick', { theirs: 'x' }, { nodeId: 'x', decidedBy: 'agreed' }],
    ['the one who followed last time', { theirs: 'y', lastWonBy: 'm-b' }, { nodeId: 'x', decidedBy: 'turn', wonBy: 'm-a' }],
    ['the other one who followed', { theirs: 'y', lastWonBy: 'm-a' }, { nodeId: 'y', decidedBy: 'turn', wonBy: 'm-b' }],
    ['a coin the first time', { theirs: 'y' }, { nodeId: 'y', decidedBy: 'coin', wonBy: 'm-b' }],
    ['waiting while the partner is in the app', {}, { blocked: 'vote', until: now + ROUTE_WAIT_MS }],
    ['a pick for another fork does not count', { theirs: 'z' }, { blocked: 'vote', until: now + ROUTE_WAIT_MS }],
    ['two hours later', { now: now + ROUTE_WAIT_MS }, { nodeId: 'x', decidedBy: 'solo' }],
    ['partner not in the app', { partnerOnline: false }, { nodeId: 'x', decidedBy: 'solo' }],
    ['nobody to wait for', { waitsForPartner: false }, { nodeId: 'x', decidedBy: 'solo' }],
  ])('%s', (_name, over, out) => { expect(resolveRoute({ ...base, ...over })).toEqual(out); });
});

describe('Together moments', () => {
  it('knows them by kind or tag', () => {
    expect(isTogether({ kind: 'snarl' })).toBe(true);
    expect(isTogether({ kind: 'tieup' })).toBe(true);
    expect(isTogether({ kind: 'scene', tags: ['together'] })).toBe(true);
    expect(isTogether({ kind: 'scene' })).toBe(false);
  });
  it('has four states', () => {
    const facts = { partnerHere: false, waitsForPartner: true, now: 10 };
    const run = { together: true, waitUntil: 20 };
    expect(togetherGate({ together: false }, facts)).toEqual({ state: 'open' });
    expect(togetherGate(run, { ...facts, partnerHere: true })).toEqual({ state: 'ready' });
    expect(togetherGate(run, facts)).toEqual({ state: 'waiting', until: 20 });
    expect(togetherGate(run, { ...facts, now: 20 })).toEqual({ state: 'released' });
    expect(togetherGate(run, { ...facts, waitsForPartner: false })).toEqual({ state: 'released' });
  });
});

describe('seals, as they may be seen', () => {
  const seal = (memberId: string, payload: string, over: Partial<SealDoc<string>> = {}): SealDoc<string> =>
    ({ v: 1, ctx: 'c', memberId, epoch: 1, payload, locked: true, by: memberId, touchedAt: 0, ...over });
  it('withholds the other answer until both are in for the same epoch', () => {
    const theirs = seal('b', 'theirs');
    const open = sealView(seal('a', 'mine'), theirs, { epoch: 1 });
    expect(open).toMatchObject({ status: 'both', theirs: 'theirs', bothLocked: true, canUnlock: false });
    const half = sealView(seal('a', 'mine', { locked: false }), theirs, { epoch: 1 });
    expect(half).toMatchObject({ status: 'theirs-sealed', theirsLocked: true });
    expect('theirs' in half).toBe(false);
    expect(sealView(undefined, theirs, { epoch: 1, open: true }).theirs).toBe('theirs');
    expect(sealView(seal('a', 'mine'), seal('b', 'old', { epoch: 0 }), { epoch: 1 })).toMatchObject({ status: 'mine-sealed', theirsLocked: false });
    expect(sealView(seal('a', 'old', { epoch: 0 }), undefined, { epoch: 1 }).mine).toBeUndefined();
  });
  it('never shows what lies under a lock of Fray', () => {
    const v = sealView(seal('a', 'mine'), seal('b', 'a draft', { by: FRAY_ID }), { epoch: 1, open: true });
    expect(v).toMatchObject({ status: 'both', theirsByFray: true });
    expect('theirs' in v).toBe(false);
  });
  it('names a context the same way each time, short and unlike any other', () => {
    expect(sealCtx('plan', 'r1')).toBe('plan.r1');
    const all = [['a', 'b.c'], ['a.b', 'c'], ['a', 'b', 'c'], ['x'.repeat(60)], ['x'.repeat(61)], ['é'], ['a', 12], [`${'y'.repeat(50)}.1`]].map((p) => sealCtx('vote', ...p));
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) expect(id).toMatch(/^[A-Za-z0-9._-]{1,40}$/);
    expect(sealCtx('vote', 'x'.repeat(60))).toBe(all[3]);
  });
});

describe('party', () => {
  it('lends Fray a kit that fits the content and is the same every time', () => {
    const c = testContent();
    const mine = { ...heroBuild('Alder', 'breakwater'), memberId: 'm-a', equip: {} };
    const callings = new Set<string>();
    for (let i = 0; i < 24; i++) {
      const fray = frayBuild(contentPort(c), c, { seed: `s${i}` }, mine, 6);
      expect(fray).toEqual(frayBuild(contentPort(c), c, { seed: `s${i}` }, mine, 6));
      expect(fray.memberId).toBe(FRAY_ID);
      expect(fray.calling).not.toBe('breakwater');
      for (const id of fray.skillIds) expect(c.has('skill', id), id).toBe(true);
      callings.add(fray.calling);
    }
    expect(callings.size).toBeGreaterThan(1);
  });
  it('is gentler when one asks, knottier only when both do', () => {
    expect([effectiveTuning('gentler', true), effectiveTuning('knottier', false), effectiveTuning('knottier', true), effectiveTuning('standard', true)])
      .toEqual(['gentler', 'standard', 'knottier', 'standard']);
  });
});

describe('links', () => {
  const l = createLinks(() => 'm-a');
  it.each([
    [l.hub(), 'rpg-hub', '/'], [l.hero(), 'rpg-hero', '/h/m-a'], [l.hero('m-b', 'orders'), 'rpg-hero', '/h/m-b/orders'],
    [l.expedition(), 'rpg-expedition', '/'], [l.expedition('x-1'), 'rpg-expedition', '/e/x-1'],
    [l.run({ id: 'r1', kind: 'snarl' }), 'rpg-battle', '/r/r1'], [l.run({ id: 'r1', kind: 'tieup' }), 'rpg-story', '/r/r1'],
    [l.run({ id: 'r1', kind: 'camp' }), 'rpg-campfire', '/r/r1'], [l.run({ id: 'r1', kind: 'cache' }), 'rpg-expedition', '/r/r1'],
    [l.gear('u1'), 'rpg-gear', '/item/u1'], [l.lodge('hearth'), 'rpg-lodge', '/s/hearth'], [l.slate(), 'rpg-quests', '/'],
    [l.yarn('y1'), 'rpg-chronicle', '/e/y1'], [l.fishing(), 'rpg-fishing', '/'], [l.galley(), 'rpg-galley', '/'],
  ])('%s', (path, moduleId, rest) => { expect(l.parse(path)).toEqual({ moduleId, rest }); });
  it('leaves other paths alone', () => {
    for (const p of ['/', '/settings', 'https://example.com/f/x', '']) expect(l.parse(p)).toBeNull();
  });
});

describe('words', () => {
  it('pass the voice lint', () => {
    expect(lintCopy(STRINGS)).toEqual([]);
    expect(lintCopy(Object.fromEntries(Object.entries(STRINGS).filter(([k]) => k.startsWith('notice.'))), { nudge: true })).toEqual([]);
  });
  it('fit where they go, with the longest names filled in', () => {
    const vars = { hero: 'Wwwwwwwwwwwwwwww', n: 40, station: STRINGS['station.chart-table'], item: 'The Second-Best Umbrella' };
    for (const key of Object.keys(STRINGS) as (keyof typeof STRINGS)[]) {
      const line = t(key, vars);
      expect(line, key).not.toMatch(/[{}]/);
      if (key.startsWith('notice.')) expect(line.length, key).toBeLessThanOrEqual(key.endsWith('title') ? NOTICE_TITLE_MAX : NOTICE_BODY_MAX);
      if (key.startsWith('feed.')) expect(line.length, key).toBeLessThanOrEqual(FEED_LINE_MAX);
    }
  });
  it('lists the same Yarn kinds as the engine', () => {
    expect([...YARN_KINDS, ...YARN_COUNTED].map((k) => k.kind).sort()).toEqual([...ENGINE_KINDS].sort());
    expect(cleanYarnData({ a: 'x'.repeat(80), b: 2.9, c: Number.NaN, d: 1, e: 1, f: 1, g: 1, h: 1, i: 1 }))
      .toEqual({ a: 'x'.repeat(60), b: 2, d: 1, e: 1, f: 1, g: 1, h: 1 });
  });
});

describe('played marks', () => {
  it('survive rubbish and keep the twenty latest', () => {
    const cell: Record<string, string> = { [PLAYED_KEY]: '{oops' };
    const device = { get: (k: string) => cell[k] ?? null, set: (k: string, v: string) => { cell[k] = v; } };
    const marks = createPlayedMarks({ device });
    expect(marks.get('r')).toEqual({ round: 0, exchanges: 0 });
    for (let i = 0; i < 25; i++) marks.set(`r${i}`, { round: i, exchanges: i });
    const again = createPlayedMarks({ device });
    expect(again.get('r24')).toEqual({ round: 24, exchanges: 24 });
    expect(again.get('r0')).toEqual({ round: 0, exchanges: 0 });
    expect(Object.keys(JSON.parse(cell[PLAYED_KEY]!) as object)).toHaveLength(20);
  });
});

describe('the folder', () => {
  const shipped = Object.entries(SOURCES).filter(([p]) => !p.includes('.test.') && !/\/(fake|testing)\.ts$/.test(p));
  const importers = (what: RegExp): string[] => shipped.filter(([, src]) => what.test(src)).map(([p]) => p.slice(2)).sort();
  it('asks for platform services in one place, for content in one, and nobody for the clock or for chance', () => {
    expect(shipped.length).toBeGreaterThan(30);
    expect(importers(/from '@\/core\/(rewards|notify|feed|services|keepsakes|days|consent)'/)).toEqual(['platform.ts']);
    expect(importers(/from '@\/kits\/rpg-content/)).toEqual(['content.ts']);
    expect(importers(/Date\.now|Math\.random|new Date\(/)).toEqual([]);
    expect(importers(/from '\.\/(fake|testing)'/)).toEqual([]);
    expect(CLIENT_V).toBe(1);
  });
});
