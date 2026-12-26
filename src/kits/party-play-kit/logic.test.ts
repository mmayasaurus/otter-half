import { describe, expect, it } from 'vitest';
import { barnacle, seeded } from './barnacle';
import { availableGames } from './catalog';
import { gameTitle, PARTY_CATALOG } from './catalog-data';
import { checkCopy } from './copy-check';
import { decodeEntry, encodeEntry, handoffSessionId } from './entry-codec';
import { closeEnough, normalizeGuess, osaDistance } from './guess';
import { LINES } from './lines';
import { comparePairs, jsonEqual, matchLine, tally } from './scoring';
import { bucketsOf, cursorOf, isQuietContent, listsOf, revealedStepsOf, sessionStatus } from './session-logic';
import { cleanCounters, combineStats } from './stats-docs';
import { BANNED_PHRASES, FEED, NOTICE, STAMP_LABELS } from './strings';
import type { PartyEntry, PartySession, RevealPolicy, Sealed, SessionStatus, StoredSession } from './types';

const DAY = 86_400_000;
const [A, B] = ['aa', 'bb'];

function session(over: Partial<PartySession> & { a?: number[]; b?: number[]; wa?: number[]; wb?: number[]; n?: number } = {}): PartySession {
  const { a = [], b = [], wa = [], wb = [], n = 3, ...rest } = over;
  const s: PartySession = {
    id: 's', moduleId: 'party-rather', mode: 'classic', createdBy: A, createdAt: 1, updatedAt: 1, pace: 'async', reveal: 'per-step',
    setting: 'apart', seed: 'x', config: {}, steps: Array(n).fill(0), sealed: {}, watched: {}, revealedSteps: [], status: 'collecting', ...rest,
  };
  s.sealed = { ...(a.length ? { [A]: a } : {}), ...(b.length ? { [B]: b } : {}) };
  s.watched = { ...(wa.length ? { [A]: wa } : {}), ...(wb.length ? { [B]: wb } : {}) };
  s.revealedSteps = revealedStepsOf(s);
  if (!rest.status && s.revealedSteps.length === n) s.status = 'revealed';
  return s;
}
const subsets = (n: number): number[][] => Array.from({ length: 2 ** n }, (_, mask) => Array.from({ length: n }, (_x, i) => i).filter((i) => mask & (1 << i)));

describe('session status and revealed steps', () => {
  const stored = (over: Partial<StoredSession> = {}): StoredSession => ({
    v: 1, moduleId: 'party-rather', mode: 'm', pace: 'async', reveal: 'per-step', setting: 'apart', seed: 's', config: {}, steps: [0, 0], sealed: {}, watched: {}, ...over,
  });
  it.each<[string, Partial<StoredSession>, number, SessionStatus]>([
    ['new', {}, 0, 'collecting'],
    ['half', { sealed: { [A]: [0, 1], [B]: [0] } }, 0, 'collecting'],
    ['both', { sealed: { [A]: [0, 1], [B]: [0, 1] } }, 0, 'revealed'],
    ['finished', { finishedAt: 5 }, 0, 'finished'],
    ['finished long ago', { finishedAt: 5 }, 90, 'finished'],
    ['withdrawn wins', { finishedAt: 5, withdrawnAt: 6 }, 0, 'archived'],
    ['30 days to the millisecond', {}, 30, 'collecting'],
    ['just past 30 days', {}, 30.001, 'archived'],
  ])('%s', (_name, over, days, want) => {
    expect(sessionStatus(stored(over), 0, days * DAY)).toBe(want);
  });
  it('needs two members, and for per-session everything', () => {
    expect(revealedStepsOf(session({ a: [0, 1] }))).toEqual([]);
    expect(revealedStepsOf(session({ a: [0, 2], b: [2, 1] }))).toEqual([2]);
    expect(revealedStepsOf(session({ reveal: 'per-session', a: [0, 1, 2], b: [0, 1] }))).toEqual([]);
    expect(revealedStepsOf(session({ reveal: 'per-session', a: [0, 1, 2], b: [0, 1, 2] }))).toEqual([0, 1, 2]);
  });
});

describe('cursor and buckets', () => {
  it.each<[string, Parameters<typeof session>[0], string, number]>([
    ['fresh', {}, 'answer', 0],
    ['a gap', { a: [0, 2] }, 'answer', 1],
    ['a reveal before the next answer', { a: [0], b: [0] }, 'reveal', 0],
    ['an answer before a later reveal', { a: [1], b: [1] }, 'answer', 0],
    ['all mine sealed', { a: [0, 1, 2], b: [0], wa: [0] }, 'waiting', -1],
    ['everything seen', { a: [0, 1, 2], b: [0, 1, 2], wa: [0, 1, 2] }, 'done', -1],
    ['finished but not watched', { status: 'finished', a: [0, 1, 2], b: [0, 1, 2], wa: [0] }, 'reveal', 1],
    ['finished early', { status: 'finished', a: [0], b: [0], wa: [0] }, 'done', -1],
    ['archived', { status: 'archived', a: [0], b: [0] }, 'done', -1],
    ['per-session, all in', { reveal: 'per-session', a: [0, 1, 2], b: [0, 1, 2] }, 'reveal', 0],
    ['per-session, only me', { reveal: 'per-session', a: [0, 1, 2] }, 'waiting', -1],
  ])('%s', (_n, over, phase, step) => {
    expect(cursorOf(session(over), A)).toEqual({ phase, step });
  });
  it('reads my private draft for per-session', () => {
    const s = session({ reveal: 'per-session' });
    expect(cursorOf(s, A, [0, 1])).toEqual({ phase: 'answer', step: 2 });
    expect(cursorOf(s, A, [0, 1, 2]).phase).toBe('waiting');
  });
  it('is sound for every combination of sealed and watched steps', () => {
    for (const reveal of ['per-step', 'per-session'] as RevealPolicy[]) {
      for (const a of subsets(3)) for (const b of subsets(3)) for (const wa of subsets(3)) {
        const s = session({ reveal, a, b, wa });
        const c = cursorOf(s, A);
        const k = bucketsOf(s, A, B);
        const where = JSON.stringify({ reveal, a, b, wa });
        if (c.phase === 'answer') expect(a, where).not.toContain(c.step);
        if (c.phase === 'reveal') { expect(s.revealedSteps, where).toContain(c.step); expect(k.toReveal, where).toBe(true); }
        if (c.phase === 'waiting') expect(a.length === 3 && s.revealedSteps.length < 3, where).toBe(true);
        if (c.phase === 'done') expect(s.revealedSteps, where).toHaveLength(3);
        expect(k.forMe && k.mineWaiting, where).toBe(false);
        expect(k.resumable && (k.forMe || k.mineWaiting || k.toReveal), where).toBe(false);
        if (k.forMe) expect(k.banked, where).toBe(false);
        if (s.status === 'collecting') expect(k.forMe || k.mineWaiting || k.toReveal || k.resumable, where).toBe(true);
      }
    }
  });
  it('banks only async sessions of mine, untouched ones included', () => {
    expect(bucketsOf(session(), A, B).banked).toBe(true);
    expect(bucketsOf(session(), B, A).banked).toBe(false);
    expect(bucketsOf(session({ pace: 'live' }), A, B).banked).toBe(false);
    expect(bucketsOf(session({ a: [0] }), A, null)).toMatchObject({ banked: true, mineWaiting: true });
  });
  it('sorts the oldest gift first and keeps the 20 latest finished', () => {
    const many = Array.from({ length: 25 }, (_, i) => session({ id: `f${i}`, status: 'finished', finishedAt: i }));
    const l = listsOf([session({ id: 'new', createdAt: 9, b: [0] }), session({ id: 'old', createdAt: 2, b: [0] }), ...many], A, B);
    expect(l.forMe.map((s) => s.id)).toEqual(['old', 'new']);
    expect(l.recent).toHaveLength(20);
    expect(l.recent[0]!.id).toBe('f24');
  });
  it('knows quiet content', () => {
    expect([[{ heat: 1, depth: 3 }], [{ heat: 2 }], [{}, { depth: 4 }], []].map(isQuietContent)).toEqual([false, true, true, false]);
  });
});

describe('scoring', () => {
  const e = (step: number, answer: string | null, prediction?: string): Sealed<string, string> => ({
    step, memberId: A, answer, sealedAt: 0, ...(prediction === undefined ? {} : { prediction }),
  });
  it('compares like for like, ascending, skipping one-sided steps', () => {
    const r = comparePairs([e(2, 'x', 'y'), e(0, 'x', 'x'), e(3, 'x')], [e(0, 'x', 'z'), e(2, 'y'), e(1, 'q')]);
    expect(r).toEqual([
      { step: 0, a: 'x', b: 'x', same: true, aKnewB: true, bKnewA: false },
      { step: 2, a: 'x', b: 'y', same: false, aKnewB: true },
    ]);
  });
  it('leaves a skip out of everything without naming it (acceptance 8)', () => {
    const r = comparePairs([e(0, null, 'x'), e(1, 'x')], [e(0, 'y', 'x'), e(1, null, 'x')]);
    expect(r).toEqual([{ step: 0, a: null, b: 'y', same: false, aKnewB: false }, { step: 1, a: 'x', b: null, same: false, bKnewA: true }]);
    expect(tally(r)).toMatchObject({ answered: 0, same: 0, biggestSplits: [] });
    expect(JSON.stringify([r, tally(r)])).not.toMatch(/skip/i);
    expect(comparePairs([e(0, null)], [e(0, null)])[0]!.same).toBe(false);
  });
  it('orders the biggest splits: both missed, one missed, the rest', () => {
    const split = (step: number, x?: boolean, y?: boolean) => ({ step, a: 1, b: 2, same: false, ...(x === undefined ? {} : { aKnewB: x }), ...(y === undefined ? {} : { bKnewA: y }) });
    expect(tally([split(0), split(1, false), split(2, false, false), split(3, true, false)])).toEqual({
      answered: 4, same: 0, insight: { a: 1, b: 0 }, discoveries: 4, biggestSplits: [2, 1, 3],
    });
  });
  it('matchLine, for every pair up to 60 (acceptance 9)', () => {
    for (let of = 0; of <= 60; of++) for (let same = 0; same <= of; same++) {
      const line = matchLine(same, of);
      expect(line).toMatch(/^[A-Z0-9].*\.$/);
      expect(line).not.toMatch(/compatib|NaN|undefined/i);
      expect(line.includes('%'), line).toBe(of >= 20 && same > 0 && same < of);
    }
    expect([matchLine(0, 0), matchLine(1, 1), matchLine(0, 1), matchLine(6, 6), matchLine(0, 6), matchLine(7, 12), matchLine(15, 20), matchLine(9, 3)])
      .toEqual(['Nothing to compare yet.', 'Twin Tide.', 'Two different answers. Ask about that one.', 'Twin Tide on all 6.',
        '6 splits out of 6. Plenty to talk about.', 'You matched on 7 of 12.', 'You matched on 15 of 20 (75%).', 'Twin Tide on all 3.']);
  });
  it('compares JSON by value', () => {
    expect(jsonEqual({ a: [1, { b: 2 }], c: undefined }, { a: [1, { b: 2 }] })).toBe(true);
    expect(jsonEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    for (const [x, y] of [[[1], { 0: 1 }], [null, {}], ['1', 1], [[1, 2], [2, 1]], [{ a: 1 }, { b: 1 }]]) expect(jsonEqual(x, y)).toBe(false);
  });
});

describe('typed guesses (acceptance 10)', () => {
  it.each([
    ['The Lighthouse!', 'lighthouse', true], ['lighthuose', 'lighthouse', true], ['crème brulee', 'Crème brûlée', true],
    ['rock n roll', 'rock and roll', true], ['boat', 'coat', false], ['cats', 'cat', true], ['3 musketeers', 'three musketeers', true],
    ['1967', '1976', false], ['sea otter', 'seaotter', true], ['otter', 'sea otter', false], ['', 'anything', false],
  ])('%s / %s', (guess, answer, want) => expect(closeEnough(guess, answer)).toBe(want));
  it('accepts alternatives, and itself, and normalises once and for all', () => {
    expect(closeEnough('tv', 'television', ['tv'])).toBe(true);
    for (const s of ['The the a boat', 'Ça va?', "it's & co", 'Seven Seas', 'boxes', '東京', 'a']) {
      expect(closeEnough(s, s)).toBe(true);
      expect(normalizeGuess(normalizeGuess(s))).toBe(normalizeGuess(s));
    }
    expect(closeEnough('!!!', '???')).toBe(false);
    expect([osaDistance('abc', 'acb'), osaDistance('', 'abc'), osaDistance('kitten', 'sitting')]).toEqual([1, 3, 3]);
  });
});

describe('launch blobs (acceptance 14)', () => {
  const text = (t: string) => btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const raw = (o: unknown) => text(JSON.stringify(o));
  const launch = { playlistId: 'n1', stepIndex: 0, returnTo: '/f/party-date-night/n/n1' };
  it('round-trips every field', () => {
    const filter = { depth: [1, 3] as [1, 3], moods: ['silly'] as never, categories: ['caf\u00e9'], packs: ['p'], minutesMax: 3 as const, include: { custom: false } };
    const full: PartyEntry = { mode: 'split-second', rounds: 7, filter, launch: { ...launch, mode: 'split-second', rounds: 7, filter } };
    expect(decodeEntry(encodeEntry(full))).toEqual(full);
    expect(decodeEntry(encodeEntry({ mode: 'classic' }))).toEqual({ mode: 'classic' });
    expect(decodeEntry(encodeEntry({ filter: { include: { custom: 'partner' } } }))).toEqual({ filter: { include: { custom: 'partner' } } });
    expect(decodeEntry(raw({ m: 'x', f: { include: { custom: 'mine', ours: 'partner' } } }))).toEqual({ mode: 'x' });
    expect(handoffSessionId(launch)).toBe('ho.n1.0');
  });
  it.each([
    ['empty', ''], ['bad characters', 'a+b='], ['not JSON', text('{oops')], ['an array', raw([1])], ['null', raw(null)],
    ['too long', 'A'.repeat(901)], ['mode', raw({ m: 'Bad Mode' })], ['mode type', raw({ m: 1 })], ['rounds 0', raw({ r: 0 })], ['rounds 51', raw({ r: 51 })],
    ['rounds 1.5', raw({ r: 1.5 })], ['step 50', raw({ ps: 50 })], ['step -1', raw({ ps: -1 })], ['playlist', raw({ pl: 'a/b' })],
    ['external', raw({ ret: 'https://example.com' })], ['protocol-relative', raw({ ret: '//example.com' })], ['script', raw({ ret: 'javascript:alert(1)' })],
    ['backslash', raw({ ret: '/\\example.com' })], ['long return', raw({ ret: `/${'a'.repeat(200)}` })], ['filter type', raw({ f: 'x' })],
    ['invalid UTF-8', text('{\u00ff}')],
  ])('rejects %s', (_n, blob) => expect(decodeEntry(blob)).toBeNull());
  it('drops what it does not know and never half-launches', () => {
    expect(decodeEntry(raw({ m: 'x', zz: 1, f: { depth: [3, 1], minutesMax: 5, evil: 1, include: { nope: true } } }))).toEqual({ mode: 'x' });
    expect(decodeEntry(raw({ m: 'x', pl: 'n1', ps: 1 }))).toEqual({ mode: 'x' });
  });
});

describe('Barnacle (acceptance 19)', () => {
  const SEEDS = Array.from({ length: 10_000 }, (_, i) => `seed-${i}`);
  it('is deterministic', () => {
    const run = (seed: string) => { const r = seeded(seed); return [r.next(), r.int(1, 6), r.next()]; };
    expect(run('a')).toEqual(run('a'));
    expect(run('a')).not.toEqual(run('b'));
    expect(barnacle.pick('s', ['x', 'y', 'z'])).toBe(barnacle.pick('s', ['x', 'y', 'z']));
    expect(barnacle.line('twin', 's')).toBe(barnacle.line('twin', 's'));
  });
  it('knows 85, 60 and 35 percent', () => {
    ([[1, 0.85], [2, 0.6], [3, 0.35]] as const).forEach(([d, want]) => {
      expect(Math.abs(SEEDS.filter((s) => barnacle.knows(s, d)).length / SEEDS.length - want)).toBeLessThan(0.02);
    });
  });
  it('misses numbers plausibly', () => {
    for (const truth of [0, 1, 7, 250, 12.5, 0.125, 1969, 2100, 1e6]) {
      const guesses = SEEDS.map((s) => barnacle.guessNumber(s, truth));
      expect(Math.min(...guesses), String(truth)).toBeGreaterThanOrEqual(0);
      const exact = guesses.filter((g) => g === truth).length / guesses.length;
      if (truth > 0) expect(exact, `exact for ${truth}`).toBeLessThanOrEqual(0.16);
      if (Number.isInteger(truth)) expect(guesses.every(Number.isInteger)).toBe(true);
    }
    expect(SEEDS.some((s) => barnacle.guessNumber(s, -20) < 0)).toBe(true);
  }, 30_000); // 90,000 samples: slow only when the machine is very busy
  it('picks by weight and refuses nonsense', () => {
    const n = SEEDS.filter((s) => barnacle.pick(s, ['a', 'b'], [3, 1]) === 'a').length;
    expect(Math.abs(n / SEEDS.length - 0.75)).toBeLessThan(0.02);
    expect(SEEDS.some((s) => barnacle.pick(s, ['a', 'b'], [0, 1]) === 'a')).toBe(false);
    expect(() => barnacle.pick('s', [])).toThrow();
    expect(() => barnacle.pick('s', ['a'], [1, 2])).toThrow();
  });
  it('repeats no line within a round, and starts each round somewhere else', () => {
    const kinds = Object.keys(LINES) as (keyof typeof LINES)[];
    for (const kind of kinds) {
      for (let round = 0; round < 50; round++) {
        const n = LINES[kind].length;
        for (const sep of [':', '.']) {
          const said = Array.from({ length: n }, (_, step) => barnacle.line(kind, `s${round}${sep}${step}`));
          expect(new Set(said).size, `${kind}, round ${round}`).toBe(n);
        }
      }
      expect(new Set(SEEDS.slice(0, 500).map((s) => barnacle.line(kind, `${s}:0`))).size, kind).toBe(LINES[kind].length);
    }
  });
  it('has enough lines, all clean', () => {
    const all = Object.values(LINES).flat();
    expect(Object.keys(LINES)).toHaveLength(9);
    for (const [kind, list] of Object.entries(LINES)) expect(list.length, kind).toBeGreaterThanOrEqual(14);
    expect(new Set(all.map((l) => l.toLowerCase())).size).toBe(all.length);
    for (const line of all) {
      expect(Array.from(line).length, line).toBeLessThanOrEqual(70);
      expect(checkCopy(line), line).toEqual([]);
      expect(line).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(line, 'one line may stay up all day').not.toMatch(/\b(morning|noon|afternoon|evening|night|tonight|midnight|breakfast|lunch|dinner|dawn|dusk|sunrise|sunset|bedtime)\b/i);
      expect(line, 'Barnacle has a name, not a pronoun').not.toMatch(/\b(he|she|him|her|his|hers)\b/i);
    }
    for (const line of LINES['solo-loss']) expect(line).not.toMatch(/los[et]|fail|wrong/i);
  });
});

describe('catalog and copy (acceptance 18)', () => {
  it('has 17 sound rows', () => {
    expect(PARTY_CATALOG).toHaveLength(17);
    expect(new Set(PARTY_CATALOG.map((g) => g.id)).size).toBe(17);
    for (const g of PARTY_CATALOG) {
      expect(g.id).toMatch(/^party-[a-z-]+$/);
      expect(g.pitch.length, g.id).toBeLessThanOrEqual(60);
      expect(checkCopy(`${g.title} ${g.pitch} ${g.quick?.label}`)).toEqual([]);
      expect(g.minutes[0]).toBeLessThanOrEqual(g.minutes[1]);
      expect(g.quick?.rounds, g.id).toBeGreaterThanOrEqual(1);
      expect(g.quick?.mode).toMatch(/^[a-z0-9-]{1,24}$/);
      if (g.embed) { expect(g.embed.defaultRounds).toBeGreaterThanOrEqual(1); expect(g.embed.modes.length).toBeGreaterThan(0); }
    }
    expect(gameTitle('party-fishy')).toBe('Something Fishy');
    expect(gameTitle('party-nope')).toBe('the Sandbar');
  });
  it('offers only what is installed', () => {
    const features = [{ id: 'party-know-you', icon: 'K', status: 'ready' }, { id: 'party-rather', icon: 'R', status: 'beta' }, { id: 'party-fishy', icon: 'F', status: 'hidden' }, { id: 'us-lists', icon: 'L', status: 'ready' }];
    const games = availableGames(features);
    expect(games.map((g) => [g.id, g.glyph])).toEqual([['party-rather', 'R'], ['party-know-you', 'K']]);
    expect(games.every((g) => !g.paces.includes('one-phone'))).toBe(true);
    expect(availableGames(features, true)[0]!.paces).toContain('one-phone');
    expect(availableGames([])).toEqual([]);
  });
  it('checks copy, whole phrases, any case, and keeps to its own rules', () => {
    for (const phrase of BANNED_PHRASES) expect(checkCopy(`Hm, ${phrase.toUpperCase()} indeed`), phrase).toHaveLength(1);
    expect(checkCopy('You should know: 90% compatibility, streaks and all')).toEqual(expect.arrayContaining(['you should', 'compatib']));
    expect(checkCopy('A bubble is waiting for you.')).toEqual([]);
    const title = 'Rather Otter';
    for (const t of [NOTICE.waiting.title, NOTICE.waiting.body(title), NOTICE.reveal.title, NOTICE.reveal.body(title), NOTICE.turn.title(title),
      NOTICE.invite.title(title), NOTICE.quiet.title, NOTICE.quiet.body, ...Object.values(FEED).map((f) => f(title)), ...Object.values(STAMP_LABELS)]) {
      expect(checkCopy(t), t).toEqual([]);
    }
  });
});

describe('counters', () => {
  it('reads both spellings and refuses the rest', () => {
    expect(cleanCounters({ plays: 1, 'party.same-wave.bestSync': 3 }, 'stats')).toEqual({ plays: 1, bestSync: 3 });
    const bads: Record<string, number>[] = [{ 'a.b': 1 }, { Up: 1 }, { ok: NaN }, { '': 1 }];
    for (const bad of bads) expect(() => cleanCounters(bad, 'stats')).toThrow(/invalid|stats/);
  });
  it('combines two members', () => {
    expect(combineStats({ n: { [A]: { x: 2 }, [B]: { x: 3, y: 1 } }, b: { [A]: { z: -4 }, [B]: { z: -9, w: 1 } } }, A, B)).toEqual({
      me: { x: 2 }, partner: { x: 3, y: 1 }, sum: { x: 5, y: 1 }, max: { x: 3, y: 1 }, best: { z: -4, w: 1 },
    });
    expect(combineStats(undefined, A, null)).toEqual({ me: {}, partner: {}, sum: {}, max: {}, best: {} });
  });
});
