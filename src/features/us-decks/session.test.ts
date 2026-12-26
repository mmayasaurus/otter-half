import { describe, expect, it } from 'vitest';
import { listPacks, slotOf } from '@/kits/us-prompt-kit';
import type { Depth, DialDepth } from '@/kits/us-prompt-kit';
import {
  APART_PACK, CARD_COUNT, DEEP_END, DEEP_PACKS, LIVE_MS, SURPRISE, aboutMinutes, clampCursor, cursorPatch, deckMaxOf, deepEndOpen,
  diveOffered, firstFor, flameStep, isDuo, isFromLater, isKnownDeck, isLive, isQuiet, lengthsFor, logOf, mintN, mintSid, newestLive,
  nextFirstUp, nextFlame, otherOf, parseSid, previewDepth, qualifies, reached, refOf, resolvePacks, settingFor, startMinutes, summaryLine,
  snapOf, stampFor, talkElapsed, togetherByPhones, totals, totalsLine, unreached, withStamp,
} from './session';
import type { CardSnap, Minutes, SessionDoc } from './session';

const T0 = Date.UTC(2026, 11, 25, 20);
const snap = (id: string, ...by: string[]): CardSnap => ({
  id, text: 'What was good today?', depth: 1, pack: 'deck-low-tide', source: 'pack', by: Object.fromEntries(by.map((m) => [m, T0])),
});
const cards = (...by: string[][]): Record<string, CardSnap> => Object.fromEntries(by.map((who, i) => [`c${i}`, snap(`lt-00${i}`, ...who)]));
const session = (over: Partial<SessionDoc> = {}): SessionDoc => ({
  v: 1, sid: '20261225-k3f9a2', day: '2026-12-25', n: 'k3f9a2', host: 'ann', mode: 'one-phone', phase: 'live',
  deck: 'deck-low-tide', deckTitle: 'Low Tide', deckEmoji: '🐚',
  opts: { packs: ['deck-low-tide'], minutes: 10, dive: false, setting: 'same-room', forms: ['text'] },
  quiet: false, firstUp: 'ben', startedAt: T0, at: 0, ...over,
});

describe('ids', () => {
  it('mints a session id that reads back to its day and letters', () => {
    for (let k = 0; k < 40; k++) {
      const n = mintN();
      expect(n).toMatch(/^[a-hjkmnp-z2-9]{6}$/);
      const sid = mintSid('2026-12-25', n);
      expect(sid).toMatch(/^\d{8}-[a-z2-9]{6}$/);
      expect(parseSid(sid)).toEqual({ day: '2026-12-25', n });
    }
    expect(mintSid('2026-12-25', 'k3f9a2')).toBe('20261225-k3f9a2');
  });
  it('throws away bytes that would favour some letters', () => {
    let calls = 0;
    const n = mintN((into) => {
      calls += 1;
      return into.fill(calls === 1 ? 255 : 0);
    });
    expect(n).toBe('aaaaaa');
    expect(calls).toBe(2);
  });
  it('refuses anything else', () => {
    for (const bad of ['', '20261225', '20261225-K3F9A2', '20261225-k3f9a', '2026-12-25-k3f9a2', '20261225-k3f9a01']) expect(parseSid(bad)).toBeNull();
  });
  it('makes a deal slot of a legal length', () => {
    const slot = slotOf(refOf(session()));
    expect(slot).toContain('2026-12-25');
    expect(slot.length).toBeLessThanOrEqual(44);
  });
});

describe('decks', () => {
  const all = listPacks('deck').map((p) => p.id);
  it('finds the packs of the mixes in the kit', () => {
    expect(all).toHaveLength(12);
    for (const id of [APART_PACK, ...DEEP_PACKS]) expect(all).toContain(id);
  });
  it('resolves a deck to its packs', () => {
    expect(resolvePacks('deck-mischief', all, 'same-room')).toEqual(['deck-mischief']);
    expect(resolvePacks(APART_PACK, all, 'apart')).toEqual([APART_PACK]);
    expect(resolvePacks(DEEP_END, all, 'same-room')).toEqual(DEEP_PACKS);
    expect(resolvePacks(SURPRISE, all, 'same-room')).toEqual(all.filter((id) => id !== APART_PACK));
    expect(resolvePacks(SURPRISE, all, 'apart')).toEqual(all);
  });
  it('knows where the two of you are', () => {
    expect(settingFor('deck-mischief', false)).toBe('same-room');
    expect(settingFor('deck-mischief', true)).toBe('apart');
    expect(settingFor(SURPRISE, true)).toBe('apart');
    expect(settingFor(APART_PACK, false)).toBe('apart');
  });
  it('knows its own shelf', () => {
    expect(isKnownDeck(SURPRISE, all)).toBe(true);
    expect(isKnownDeck(DEEP_END, all)).toBe(true);
    expect(isKnownDeck('deck-mischief', all)).toBe(true);
    expect(isKnownDeck('ours', all)).toBe(false);
  });
  it('offers four lengths, two for The Deep End, and starts at the last choice', () => {
    expect(lengthsFor('deck-mischief').map((m) => CARD_COUNT[m])).toEqual([3, 5, 7, 10]);
    expect(lengthsFor(DEEP_END)).toEqual([15, 25]);
    expect(startMinutes('deck-mischief', 5)).toBe(5);
    expect(startMinutes(DEEP_END, 5)).toBe(15);
    expect(startMinutes(DEEP_END, 25)).toBe(25);
    expect(startMinutes('deck-mischief', 12)).toBe(15);
    expect(startMinutes('deck-mischief', 99)).toBe(25);
  });
});

describe('depth', () => {
  it('previews every combination', () => {
    for (const effective of [1, 2, 3] as DialDepth[]) for (const minutes of [5, 10, 15, 25] as Minutes[]) {
      for (const dive of [true, false]) for (const max of [1, 2, 3, 4] as Depth[]) {
        const base = Math.min(effective, minutes === 5 ? 2 : 3);
        const want = Math.min(dive && minutes >= 15 ? 4 : base, max);
        expect(previewDepth(effective, minutes, dive, max), `${effective} ${minutes} ${dive} ${max}`).toBe(want);
      }
    }
    expect(previewDepth(3, 5, true, 4)).toBe(2);
    expect(previewDepth(1, 25, true, 4)).toBe(4);
    expect(previewDepth(3, 25, false, 4)).toBe(3);
  });
  it('offers a Dive only for a long enough evening on a deck that has one', () => {
    expect([5, 10, 15, 25].map((m) => diveOffered(m as Minutes, 4))).toEqual([false, false, true, true]);
    expect(diveOffered(25, 3)).toBe(false);
    const packs = listPacks('deck');
    expect(deckMaxOf(DEEP_PACKS, packs)).toBe(4);
    expect(deckMaxOf(['deck-low-tide'], packs)).toBeLessThan(4);
    expect(deckMaxOf([], packs)).toBe(1);
  });
  it('opens The Deep End for two at Swim, or by agreement', () => {
    expect([deepEndOpen(3, false), deepEndOpen(2, false), deepEndOpen(1, true)]).toEqual([true, false, true]);
    expect([isQuiet(DEEP_END, false), isQuiet('deck-mischief', true), isQuiet('deck-mischief', false)]).toEqual([true, true, false]);
  });
});

describe('the flame', () => {
  it('alternates from one evening to the next, whoever hosts', () => {
    expect(nextFirstUp([], 'ann', 'ben')).toBe('ben');
    expect(nextFirstUp([], 'ben', 'ann')).toBe('ann');
    const past = [session({ firstUp: 'ben', startedAt: 1 }), session({ firstUp: 'ann', startedAt: 3 }), session({ firstUp: 'ben', startedAt: 2 })];
    expect(nextFirstUp(past, 'ann', 'ben')).toBe('ben');
    expect(nextFirstUp(past, 'ben', 'ann')).toBe('ben');
    expect(nextFirstUp([...past, session({ firstUp: 'ben', startedAt: 9, deletedAt: 10 })], 'ann', 'ben')).toBe('ann');
    expect(nextFirstUp(past, 'ann', null)).toBe('ann');
  });
  it('alternates per card', () => {
    const s = session({ firstUp: 'ben' });
    expect([0, 1, 2, 3].map((i) => firstFor(s, i, 'ann', 'ben'))).toEqual(['ben', 'ann', 'ben', 'ann']);
    expect(otherOf('ben', 'ann', 'ben')).toBe('ann');
    expect([0, 1].map((i) => firstFor(session({ firstUp: 'ann' }), i, 'ann', null))).toEqual(['ann', null]);
  });
  it('starts again on every card and stops in the middle', () => {
    const s = session({ flame: { i: 1, n: 2 } });
    expect([flameStep(s, 1), flameStep(s, 2), flameStep(session(), 0)]).toEqual([2, 0, 0]);
    expect([nextFlame(0), nextFlame(1), nextFlame(2)]).toEqual([1, 2, 2]);
  });
});

describe('the cursor', () => {
  it('stays inside the deal', () => {
    expect([clampCursor(-1, 5), clampCursor(2, 5), clampCursor(9, 5), clampCursor(3, 0), clampCursor(Number.NaN, 5)]).toEqual([0, 2, 4, 0, 0]);
  });
  it('moves one card however many phones tap Next', () => {
    const s = session({ at: 1, talk: { i: 1, since: T0 } });
    const a = cursorPatch(s.at, s.at + 1, 5);
    const b = cursorPatch(s.at, s.at + 1, 5);
    expect(a).toEqual({ at: 2, flame: { i: 2, n: 0 }, talk: null });
    expect({ ...s, ...a, ...b }).toEqual({ ...s, ...a });
    expect(cursorPatch(2, 2, 5)).toBeNull();
    expect(cursorPatch(4, 5, 5)).toBeNull();
    expect(cursorPatch(0, -1, 5)).toBeNull();
  });
  it('counts talking time within reason', () => {
    expect([talkElapsed(100, 5100), talkElapsed(100, 50), talkElapsed(0, 9e9)]).toEqual([5000, 0, 3_600_000]);
  });
});

describe('what happened', () => {
  it('lists the reached cards in order', () => {
    const s = session({ cards: { c2: snap('x', 'ann'), c0: snap('y', 'ann'), c10: snap('z', 'ann') } });
    expect(reached(s).map((r) => r.i)).toEqual([0, 2, 10]);
    expect(unreached(s, 4)).toEqual([1, 3]);
    expect(reached(session())).toEqual([]);
  });
  it('stamps a card once per phone, and again after a swap', () => {
    const prompt = { id: 'lt-001', text: 'Tell {partner} one thing.', depth: 1 as const, pack: 'deck-low-tide' };
    const mine = snapOf(prompt, 'pack', 'ann', T0);
    expect(mine).toEqual({ ...prompt, source: 'pack', by: { ann: T0 } });
    const s = session();
    expect(stampFor(s, 0, mine)).toBe(mine);
    const once = withStamp(s, 0, mine);
    expect(stampFor(once, 0, mine)).toBeNull();
    const both = withStamp(once, 0, snapOf(prompt, 'pack', 'ben', T0 + 5));
    expect(both.cards?.c0?.by).toEqual({ ann: T0, ben: T0 + 5 });
    const swapped = snapOf({ ...prompt, id: 'lt-002' }, 'pack', 'ann', T0 + 9);
    expect(stampFor(both, 0, swapped)).toBe(swapped);
    expect(withStamp(both, 0, swapped).cards?.c0).toMatchObject({ id: 'lt-002', by: { ann: T0 + 9, ben: T0 + 5 } });
    expect(s.cards).toBeUndefined();
  });
  it('knows when the other phone has looked in', () => {
    expect(isDuo(session({ cards: cards(['ann'], ['ann', 'ben']) }), 'ben')).toBe(true);
    expect(isDuo(session({ cards: cards(['ann'], ['ann']) }), 'ben')).toBe(false);
    expect(isDuo(session({ cards: cards(['ann']) }), null)).toBe(false);
  });
  it('calls it together only when both phones showed half the cards', () => {
    const five = (theirs: number): SessionDoc => session({ cards: cards(...[0, 1, 2, 3, 4].map((i) => (i < theirs ? ['ann', 'ben'] : ['ann']))) });
    expect([1, 2, 3, 5].map((n) => togetherByPhones(five(n), 5, 'ann', 'ben'))).toEqual([false, false, true, true]);
    expect(togetherByPhones(session({ cards: cards(['ann', 'ben'], ['ann', 'ben'], ['ann']) }), 3, 'ann', 'ben')).toBe(true);
    expect(togetherByPhones(five(5), 5, 'ann', null)).toBe(false);
    expect(togetherByPhones(session(), 0, 'ann', 'ben')).toBe(false);
  });
  it('rewards a finished evening of three cards and two minutes', () => {
    const good = session({ endedHow: 'finished', endedAt: T0 + 120_000, count: 5, cards: cards(['ann'], ['ann'], ['ann']) });
    expect(qualifies(good)).toBe(true);
    expect(qualifies({ ...good, endedAt: T0 + 119_999 })).toBe(false);
    expect(qualifies({ ...good, cards: cards(['ann'], ['ann']) })).toBe(false);
    expect(qualifies({ ...good, cards: cards(['ann'], ['ann']), count: 2 })).toBe(true);
    expect(qualifies({ ...good, endedHow: 'empty' })).toBe(false);
    expect(qualifies({ ...good, endedAt: undefined })).toBe(false);
  });
  it('glows for a day', () => {
    expect(isLive(session(), T0 + LIVE_MS - 1)).toBe(true);
    expect(isLive(session(), T0 + LIVE_MS)).toBe(false);
    expect(isLive(session({ endedAt: T0 + 1 }), T0 + 2)).toBe(false);
    expect(isLive(session({ deletedAt: T0 + 1 }), T0 + 2)).toBe(false);
  });
  it('keeps its paws off sessions from a newer app', () => {
    expect(isFromLater(session())).toBe(false);
    expect(isFromLater({ v: 2, mode: 'one-phone', phase: 'live' })).toBe(true);
    expect(isFromLater({ v: 1, mode: 'async', phase: 'live' })).toBe(true);
    expect(isFromLater({ v: 1, mode: 'one-phone', phase: 'setup' })).toBe(true);
  });
  it('sorts evenings into the one still glowing and the log', () => {
    const live = session({ sid: 'live', startedAt: T0 });
    const older = session({ sid: 'older', startedAt: T0 - 1000 });
    const done = session({ sid: 'done', startedAt: T0 - 500, endedAt: T0, endedHow: 'finished', cards: cards(['ann']) });
    const drifted = session({ sid: 'drifted', startedAt: T0 - LIVE_MS, cards: cards(['ann'], ['ann']) });
    const nothing = session({ sid: 'nothing', startedAt: T0 - 900, endedAt: T0, endedHow: 'empty' });
    const gone = session({ sid: 'gone', startedAt: T0 - 800, endedAt: T0, deletedAt: T0, cards: cards(['ann']) });
    const all = [drifted, older, live, done, nothing, gone];
    expect(newestLive(all, T0)?.sid).toBe('live');
    expect(newestLive([done], T0)).toBeNull();
    expect(logOf(all, T0).map((s) => s.sid)).toEqual(['done', 'drifted']);
    expect(summaryLine(drifted)).toBe('2 cards');
    expect(summaryLine({ ...done, startedAt: T0 - 20 * 60_000 })).toBe('1 card · about 20 minutes');
  });
  it('talks about time loosely', () => {
    expect([0, 89_999, 90_000, 20.4 * 60_000, 90 * 60_000, 91 * 60_000].map(aboutMinutes))
      .toEqual(['a couple of minutes', 'a couple of minutes', 'about 2 minutes', 'about 20 minutes', 'about 90 minutes', 'a long while']);
  });
  it('adds up what the two of you have, once', () => {
    const t = totals([
      session({ endedAt: T0 + 5.5 * 60_000, endedHow: 'finished', cards: cards(['ann'], ['ann'], ['ann']) }),
      session({ cards: cards(['ann']) }), session(), session({ deletedAt: T0, cards: cards(['ann']) }),
    ], [{ promptId: 'a', by: 'ann' }, { promptId: 'a', by: 'ben' }, { promptId: 'b', by: 'ann' }]);
    expect(t).toEqual({ evenings: 2, cards: 4, minutes: 5, hearts: 3, ours: 1 });
    expect(totalsLine(t)).toBe('2 evenings · 4 cards · 3 hearts');
    expect(totalsLine({ ...t, evenings: 1, cards: 1, hearts: 0 })).toBe('1 evening · 1 card');
  });
});
