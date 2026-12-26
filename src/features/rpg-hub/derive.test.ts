import { describe, expect, it } from 'vitest';
import { manifest } from '@/kits/rpg-content';
import type { ExpeditionMap, YarnEntry } from '@/kits/rpg-engine';
import {
  ceremonyQueue, chapterLine, chapterProgress, closing, effectiveKettle, fallbackLegs, firstSight, islandStates, isOlder, knackPending,
  learnPending, legLine, lineIndexes, lineStates, litSince, peekOffset, starsOf, tileList, toPreload, traitPoints, unlockRows, wantTuning,
} from './derive';
import type { CeremonyInput, Chapters, KettleDepth, SeenDoc } from './derive';

const chapters: Chapters = manifest.chapters.map((c) => ({ ...c, available: true }));
const ids = (n: number): string[] => Array.from({ length: n }, (_, i) => `ch${i}`);
const rows = (n: number): Pick<ExpeditionMap, 'nodes'> => ({ nodes: Array.from({ length: n }, (_, row) => ({ id: `n${row}`, row, lane: 0, kind: 'untangle', next: [] })) });

describe('the map', () => {
  const states = (c: Chapters, at: string, tied: string[]): string => islandStates(c, at, tied).map((i) => i.state[0]).join('');
  it('at the start, half way, with a pack missing, and at the end', () => {
    expect(states(chapters, 'ch0', [])).toBe('crffffffff');
    expect(states(chapters, 'ch4', ids(4))).toBe('ttttcrffff');
    expect(states(chapters.map((c) => ({ ...c, available: c.index < 4 })), 'ch4', ids(4))).toBe('ttttrfffff');
    expect(states(chapters, 'ch9', ids(10))).toBe('tttttttttt');
    expect(states(chapters.map((c) => ({ ...c, available: c.index < 4 })), 'ch3', ids(4))).toBe('ttttrfffff');
  });
  it('flags fly on tied islands only, and every island has its name', () => {
    const all = islandStates(chapters, 'ch1', ['ch0'], ['pebble-harbor', 'greenhush']);
    expect(all.map((i) => i.flag)).toEqual([true, ...Array.from({ length: 9 }, () => false)]);
    expect(all.every((i) => i.name)).toBe(true);
  });
  it('lines: an unseen one stays slack until its card is on', () => {
    const at = (lighting: boolean) => lineStates(['ch0', 'ch1', 'ch9'], [0], lighting).map((l) => (l.justLit ? 'J' : l.tied ? 't' : '-')).join('');
    expect(at(false)).toBe('t--------');
    expect(at(true)).toBe('tJ-------');
    expect(lineStates([], [], true).some((l) => l.tied || l.justLit)).toBe(false);
    expect(lineStates(ids(10), [0, 1, 2, 3, 4, 5, 6, 7, 8], true).every((l) => l.tied && !l.justLit)).toBe(true);
    expect(lineIndexes(['ch3', 'ch9', 'ch0', 'odd'])).toEqual([0, 3]);
  });
  it('stars take the slot of their chapter', () => {
    expect(starsOf(chapters, [{ name: 'Biscuit', chapterId: 'ch1' }])).toEqual([{ name: 'Biscuit', x: 180, y: 14 }]);
  });
  it('the lighting starts when the newest of the lines was tied', () => {
    const e = (id: string, at: number, chapterId: string): YarnEntry => ({ id, at, by: 'both', kind: 'line.tied', chapterId, data: { chapterId } });
    expect(litSince([e('a', 5, 'ch0'), e('b', 9, 'ch1'), e('c', 12, 'ch2')], ['ch0', 'ch1'])).toBe(9);
    expect(litSince([], ['ch0'])).toBeUndefined();
  });
  it('the folded map keeps the island in view and never shows past its edges', () => {
    expect(peekOffset('pebble-harbor', 360)).toBe(220);
    expect(peekOffset('the-first-mooring', 360)).toBe(18);
    expect(peekOffset('winterline', 360)).toBe(102);
    expect(peekOffset(undefined, 328)).toBe(Math.round((460 * 328) / 360 - 240));
  });
});

describe('chapterProgress', () => {
  const at = (legs: number, done: number, cleared: number, tied = false) => chapterProgress({
    legs, done, tied, expedition: cleared < 0 ? null : { at: cleared === 0 ? null : `n${cleared - 1}`, map: rows(5) },
  });
  const beats = (...a: Parameters<typeof at>): string => at(...a).beats.map((b) => b[0]).join('');
  it('four legs: one beat each', () => {
    expect([0, 1, 2, 3, 4].map((d) => beats(4, d, -1))).toEqual(['naaa', 'dnaa', 'ddna', 'dddn', 'dddn']);
    expect(beats(4, 0, 4)).toBe('naaa');
    expect(beats(4, 0, 5)).toBe('dnaa');
  });
  it('one leg: the beats follow the stops', () => {
    expect([0, 1, 2, 3, 4, 5].map((c) => beats(1, 0, c))).toEqual(['naaa', 'naaa', 'dnaa', 'ddna', 'dddn', 'dddn']);
    expect(beats(1, 1, -1)).toBe('dddn');
  });
  it('two legs', () => {
    expect(beats(2, 0, 3)).toBe('dnaa');
    expect(beats(2, 1, -1)).toBe('ddna');
    expect(beats(2, 1, 3)).toBe('dddn');
    expect(beats(2, 2, -1)).toBe('dddn');
  });
  it('tying up is what finishes the last beat', () => {
    expect(beats(4, 4, -1, true)).toBe('dddd');
    expect(beats(4, 0, -1, true)).toBe('dddd');
  });
  it('whole numbers only, whatever comes in', () => {
    for (let d = -1; d < 7; d++) for (let c = -1; c < 6; c++) for (const legs of [0, 1, 2, 4]) {
      const p = at(legs, d, c);
      expect(Number.isInteger(p.p1000) && p.p1000 >= 0 && p.p1000 <= 1000).toBe(true);
      expect(p.stop).toBeLessThanOrEqual(p.stops);
      expect(p.beats).toHaveLength(4);
    }
    expect([0, 1, 5, 9].map(fallbackLegs)).toEqual([1, 4, 4, 2]);
  });
  it('the line under the beats', () => {
    const c = { tied: false, available: true, legsDone: 1, regionName: 'Greenhush' };
    expect(legLine(at(4, 1, 2), c)).toBe('Leg 2 of 4 · stop 3 of 5');
    expect(legLine(at(4, 1, -1), c)).toBe('Leg 2 of 4 is ready when you are.');
    expect(legLine(at(4, 4, -1), { ...c, legsDone: 4 })).toBe('The line is ready to be tied.');
    expect(legLine(at(4, 0, -1), { ...c, available: false })).toBe('The chart past here is still being inked.');
    expect(legLine(at(4, 4, -1, true), { ...c, tied: true })).toBe('Tied. Greenhush is snug.');
    expect(chapterLine('prologue', { index: 0, title: 'Two Ends' })).toBe('Prologue · Two Ends');
    expect(chapterLine('chapter', { index: 3, title: 'Postage Due' })).toBe('Chapter 3 · Postage Due');
    expect(chapterLine('tending', { index: 9, title: 'The Long Hold' })).toBe('Tending · every line lit');
  });
  it('fetches the next chapter in time', () => {
    expect(toPreload(chapters, 'ch0', 0, false)).toBeNull();
    expect(toPreload(chapters, 'ch0', 0, true)).toBe('ch1');
    expect(toPreload(chapters, 'ch2', 2, true)).toBeNull();
    expect(toPreload(chapters, 'ch2', 3, false)).toBe('ch3');
    expect(toPreload(chapters, 'ch9', 3, false)).toBeNull();
    expect(toPreload(chapters.map((c) => ({ ...c, available: false })), 'ch2', 3, false)).toBeNull();
  });
});

describe('what a Tender may still pick', () => {
  const hero = (known: number, traits: number, path?: string) => ({ knownSkillIds: ids(known), traits: { brawn: traits, finesse: 0, wits: 0, heart: 0 }, ...(path ? { path } : {}) });
  it('skills, Path and Trait points', () => {
    expect(learnPending(hero(3, 4), 1)).toBe(false);
    expect(learnPending(hero(2, 4), 1)).toBe(true);
    expect(learnPending(hero(8, 5), 9)).toBe(false);
    expect(learnPending(hero(8, 6), 10)).toBe(true);
    expect(learnPending(hero(8, 6, 'p'), 10)).toBe(false);
    expect(learnPending(hero(8, 5, 'p'), 10)).toBe(true);
    expect([1, 4, 5, 30].map(traitPoints)).toEqual([4, 4, 5, 10]);
  });
  it('Pair Knacks at 8, 16 and 24, for two', () => {
    expect([7, 8, 15, 16, 24].map((l) => knackPending(true, 0, l))).toEqual([false, true, true, true, true]);
    expect(knackPending(true, 1, 15)).toBe(false);
    expect(knackPending(true, 2, 24)).toBe(true);
    expect(knackPending(false, 0, 24)).toBe(false);
  });
});

describe('tiles', () => {
  const all = { hasMyHero: true, items: 0, yarn: true, linesTied: ids(3), known: [] as string[], learn: false };
  it('need their module and their gate', () => {
    expect(tileList({ ...all, has: () => false })).toEqual([]);
    expect(tileList({ ...all, has: () => true }).map((t) => t.id)).toEqual(['rpg-hero', 'rpg-gear', 'rpg-chronicle', 'rpg-lodge', 'rpg-quests', 'rpg-fishing', 'rpg-galley']);
    expect(tileList({ ...all, linesTied: [], has: () => true }).map((t) => t.id)).toEqual(['rpg-hero', 'rpg-chronicle']);
    expect(tileList({ ...all, linesTied: [], items: 1, yarn: false, has: () => true }).map((t) => t.id)).toEqual(['rpg-hero', 'rpg-gear']);
    expect(tileList({ ...all, linesTied: ['ch0'], has: (id) => id === 'rpg-lodge' || id === 'rpg-galley' }).map((t) => t.id)).toEqual(['rpg-lodge']);
  });
  it('carry their dots', () => {
    const [mine, bag] = tileList({ ...all, known: ['rpg-gear'], learn: true, has: () => true });
    expect(mine).toMatchObject({ fresh: true, learn: true });
    expect(bag).toMatchObject({ fresh: false, learn: false });
  });
});

describe('settings', () => {
  it('wantTuning, all eight', () => {
    const table = [false, true].flatMap((a) => [false, true].flatMap((b) => [false, true].map((k) => wantTuning(a, b, k))));
    expect(table).toEqual(['standard', 'knottier', 'gentler', 'gentler', 'gentler', 'gentler', 'gentler', 'gentler']);
  });
  it('effectiveKettle, all nine', () => {
    const d: KettleDepth[] = ['sparks', 'embers', 'deep-coals'];
    expect(d.map((a) => d.map((b) => effectiveKettle(a, b)))).toEqual([['sparks', 'sparks', 'sparks'], ['sparks', 'embers', 'embers'], ['sparks', 'embers', 'deep-coals']]);
    expect(effectiveKettle('deep-coals', 'deep-coals', false)).toBe('embers');
  });
});

describe('ceremonies', () => {
  const seen = (over: Partial<SeenDoc> = {}): SeenDoc => ({ ...firstSight({ level: 1, linesTied: [], now: 5 }), sworn: true, ...over });
  const input = (over: Partial<CeremonyInput> = {}): CeremonyInput =>
    ({ seen: seen(), level: 1, linesTied: [], hasMyHero: true, hasPartnerHero: false, myHeroIsOlder: true, ...over });
  const names = (i: CeremonyInput): string[] => ceremonyQueue(i).map((c) => c.t);

  it('first sight of a journey under way: sworn in, and nothing else', () => {
    const doc = firstSight({ level: 9, linesTied: ['ch0', 'ch1'], now: 77 });
    expect(doc).toMatchObject({ level: 9, chapters: ['ch0', 'ch1'], lines: [0, 1], recapAt: 77, sworn: false, prologue: false });
    const i = input({ seen: doc, level: 9, linesTied: ['ch0', 'ch1'], hasPartnerHero: true, myHeroIsOlder: false });
    expect(ceremonyQueue(i)).toEqual([{ t: 'sworn', second: true }]);
    expect(names(input({ hasMyHero: false }))).toEqual([]);
  });
  it('a joiner who read the prologue long ago still sees only the swearing-in', () => {
    const i = input({ seen: seen({ sworn: false }), level: 6, linesTied: ['ch0'], hasPartnerHero: true, myHeroIsOlder: false });
    expect(names(i)).toEqual(['sworn']);
    const after = { ...i, seen: { ...i.seen, ...closing(ceremonyQueue(i)[0]!, i) } };
    expect(ceremonyQueue(after)).toEqual([]);
    expect(after.seen).toMatchObject({ level: 6, chapters: ['ch0'], lines: [0], partnerHero: true });
  });
  it('the order, one at a time until nothing is left', () => {
    let i = input({ seen: seen({ sworn: false }), level: 5, linesTied: ['ch1', 'ch0'], hasPartnerHero: true });
    const shown: string[] = [];
    for (let c = ceremonyQueue(i)[0]; c; c = ceremonyQueue(i)[0]) {
      shown.push(c.t);
      i = { ...i, seen: { ...i.seen, ...closing(c, i) } };
      expect(shown.length).toBeLessThan(9);
    }
    expect(shown).toEqual(['sworn', 'joined', 'line-tied', 'level-up']);
    expect(i.seen).toMatchObject({ lines: [0, 1], chapters: ['ch0', 'ch1'], level: 5 });
  });
  it('several lines light in chapter order, in one card; the last chapter has no line', () => {
    expect(ceremonyQueue(input({ linesTied: ['ch9', 'ch8', 'ch7'], seen: seen({ chapters: ['ch7'] }) })))
      .toEqual([{ t: 'line-tied', chapterIds: ['ch8', 'ch9'], lineIndexes: [8] }]);
  });
  it('several levels are one card with merged rows', () => {
    const [c] = ceremonyQueue(input({ level: 10 }));
    expect(c).toMatchObject({ t: 'level-up', from: 1, to: 10 });
    const texts = unlockRows(c!.t === 'level-up' ? c!.unlocks : []).map((r) => r.text);
    expect(texts).toContain('A Path to choose');
    expect(texts).toContain('A Pair Knack to pick together');
    expect(texts.some((t) => /^A new skill to learn × \d+$/.test(t))).toBe(true);
    expect(new Set(texts).size).toBe(texts.length);
    expect(unlockRows([{ level: 5, kind: 'trait', n: 1 }])).toEqual([{ kind: 'trait', text: '+1 to a Trait' }]);
  });
  it('"joined" is for whoever held an end first, and both phones agree who that is', () => {
    expect(names(input({ hasPartnerHero: true }))).toEqual(['joined']);
    expect(names(input({ hasPartnerHero: true, myHeroIsOlder: false }))).toEqual([]);
    expect(names(input({ hasPartnerHero: true, seen: seen({ partnerHero: true }) }))).toEqual([]);
    const [a, b] = [{ id: 'a', at: 5 }, { id: 'b', at: 5 }];
    expect(isOlder(a, b)).not.toBe(isOlder(b, a));
    expect(isOlder({ id: 'z', at: 1 }, a)).toBe(true);
  });
});
