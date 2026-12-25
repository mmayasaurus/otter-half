import { describe, expect, it, vi } from 'vitest';
import type { DealFilter, Dealt } from '@/kits/party-deck-kit';
import { barnacle } from '@/kits/party-play-kit';
import { completionOptions, dealFilter, drawCard, otterWeights, type DealInput, type Filters, type Hand } from './deal';
import { COZY_MOODS, LIVELY_MOODS } from './decks';
import type { Kind, TurnEntry } from './game';

const any: Filters = { energy: 'any', noProps: false };
const ctx: DealInput = { turnNo: 5, warmOn: false, quiet: false, onePhone: false };

describe('dealFilter', () => {
  it.each<[Kind, boolean, boolean, string[]]>([
    ['share', false, false, ['core']], ['share', true, true, ['core', 'warm']],
    ['dare', false, false, ['core', 'props']], ['dare', true, false, ['core']],
    ['dare', false, true, ['core', 'props', 'warm']], ['dare', true, true, ['core', 'warm']],
  ])('%s, no props %s, warm %s', (kind, noProps, warmOn, packs) => {
    expect(dealFilter(kind, { ...any, noProps }, { ...ctx, warmOn, quiet: warmOn }).packs).toEqual(packs);
  });
  it('turns the energy into moods, and a launch filter wins', () => {
    expect(dealFilter('share', any, ctx)).not.toHaveProperty('moods');
    expect(dealFilter('share', { ...any, energy: 'cozy' }, ctx).moods).toEqual(COZY_MOODS);
    expect(dealFilter('dare', { ...any, energy: 'lively' }, ctx).moods).toEqual(LIVELY_MOODS);
    const launched = dealFilter('dare', { ...any, energy: 'lively' }, { ...ctx, launchFilter: { moods: ['dreamy'], minutesMax: 3 } });
    expect(launched).toMatchObject({ moods: ['dreamy'], minutesMax: 3 });
  });
  it('warms up: no Swim in the first two turns, no depth for dares', () => {
    expect([1, 2, 3, 40].map((turnNo) => dealFilter('share', any, { ...ctx, turnNo }).depth)).toEqual([[1, 2], [1, 2], [1, 3], [1, 3]]);
    expect(dealFilter('dare', any, ctx)).not.toHaveProperty('depth');
  });
  it('offers the camera unless the game is quiet, and bottles unless it is one phone', () => {
    expect(dealFilter('dare', any, ctx)).toMatchObject({ have: ['camera'], include: { custom: true, ours: false, wildcards: false, saved: false } });
    expect(dealFilter('dare', any, { ...ctx, quiet: true }).have).toEqual([]);
    expect(dealFilter('dare', any, { ...ctx, onePhone: true }).include?.custom).toBe(false);
  });
});

describe('drawCard', () => {
  const packCard = (id: string): Dealt<{ text: string }> => ({ id, source: 'pack', card: { id, depth: 1, heat: 0, text: id } });
  const bottle = (id: string, authorId: string): Dealt<{ text: string }> => ({ id, source: 'custom', authorId, card: { id, depth: 1, heat: 0, text: id } });
  const hand = (answer: (f: DealFilter, call: number) => Dealt<{ text: string }> | undefined) => {
    const asked: DealFilter[] = [];
    const skip = vi.fn(async () => {});
    const deal = vi.fn(async (_n: number, f: DealFilter = {}) => { asked.push(f); const d = answer(f, asked.length); return d ? [d] : []; });
    return { deck: { deal, skip } as Hand, asked, skip };
  };
  const me = { me: 'a', place: 'apart' as const };
  const filter = dealFilter('share', { ...any, energy: 'cozy' }, ctx);

  it('takes the first card that fits', async () => {
    const h = hand(() => packCard('dss-0001'));
    expect(await drawCard(h.deck, 'share', filter, me)).toEqual({ kind: 'share', cardId: 'dss-0001', bottle: false, setting: 'apart' });
    expect(h.asked).toEqual([filter]);
    expect(h.skip).not.toHaveBeenCalled();
  });
  it('lets go of the energy, then of the depth, then gives up', async () => {
    const h = hand((f) => (f.moods || f.depth ? undefined : packCard('dss-0002')));
    expect((await drawCard(h.deck, 'share', filter, me))?.cardId).toBe('dss-0002');
    expect(h.asked.map((f) => [Boolean(f.moods), Boolean(f.depth)])).toEqual([[true, true], [false, true], [false, false]]);
    expect(await drawCard(hand(() => undefined).deck, 'share', filter, me)).toBeNull();
  });
  it('hands out a bottle from my partner, unsigned but with its author kept', async () => {
    const h = hand(() => bottle('btl_1', 'b'));
    expect(await drawCard(h.deck, 'dare', filter, me)).toEqual({ kind: 'dare', cardId: 'btl_1', bottle: true, authorId: 'b', setting: 'apart' });
  });
  it('puts my own bottle back and deals from the box', async () => {
    const h = hand((f) => (f.include?.custom ? bottle('btl_9', 'a') : packCard('dss-0003')));
    expect(await drawCard(h.deck, 'share', filter, me)).toMatchObject({ cardId: 'dss-0003', bottle: false });
    expect(h.skip).toHaveBeenCalledExactlyOnceWith('btl_9');
  });
  it('tries again when the deck gives something that is not a card, or the card just passed', async () => {
    const h = hand((_f, call) => (call === 1 ? { id: 'x', source: 'resting' } : packCard('dss-0004')));
    expect((await drawCard(h.deck, 'share', filter, me))?.cardId).toBe('dss-0004');
    const same = hand((_f, call) => packCard(call === 1 ? 'dss-0005' : 'dss-0006'));
    expect((await drawCard(same.deck, 'share', filter, { ...me, notThis: 'dss-0005' }))?.cardId).toBe('dss-0006');
  });
});

describe('completionOptions', () => {
  const photo = { needs: ['camera' as const], apart: { via: 'photo' as const } };
  it.each([
    ['a share together', { kind: 'share', setting: 'together' }, 'aloud', ['typed']],
    ['a share apart', { kind: 'share', setting: 'apart' }, 'typed', ['aloud']],
    ['a bottled share apart', { kind: 'share', setting: 'apart', bottle: true }, 'typed', ['aloud']],
    ['a dare together', { kind: 'dare', setting: 'together' }, 'did', []],
    ['a camera dare together', { kind: 'dare', setting: 'together', card: photo }, 'did', ['photo']],
    ['a camera dare together, quiet', { kind: 'dare', setting: 'together', card: photo, quiet: true }, 'did', []],
    ['a photo dare apart', { kind: 'dare', setting: 'apart', card: photo }, 'photo', ['report']],
    ['a photo dare apart, quiet', { kind: 'dare', setting: 'apart', card: photo, quiet: true }, 'report', []],
    ['a text dare apart', { kind: 'dare', setting: 'apart', card: { apart: { via: 'text' } } }, 'text', ['report']],
    ['a report dare apart', { kind: 'dare', setting: 'apart', card: { apart: { via: 'report' } } }, 'report', []],
    ['a bottled dare together', { kind: 'dare', setting: 'together', bottle: true }, 'did', []],
    ['a bottled dare apart', { kind: 'dare', setting: 'apart', bottle: true }, 'report', []],
  ] as const)('%s', (_, given, primary, others) => {
    expect(completionOptions({ bottle: false, quiet: false, ...given } as Parameters<typeof completionOptions>[0])).toEqual({ primary, others });
  });
});

describe('the otter', () => {
  const log = (...kinds: Kind[]) => kinds.flatMap((kind, i): TurnEntry[] => [0, 1].map((seat) => (
    { n: i * 2 + seat + 1, seat: seat as 0 | 1, at: 0, kind: seat ? 'share' : kind, cardId: 'x', bottle: false, setting: 'apart', how: 'did' })));
  it('is fair until two of mine in a row are the same', () => {
    expect(otterWeights([], 0)).toEqual([1, 1]);
    expect(otterWeights(log('dare'), 0)).toEqual([1, 1]);
    expect(otterWeights(log('share', 'dare'), 0)).toEqual([1, 1]);
    expect(otterWeights(log('dare', 'dare'), 0)).toEqual([3, 1]);
    expect(otterWeights(log('share', 'share'), 0)).toEqual([1, 3]);
  });
  it('picks the other kind about three times in four after that', () => {
    const picks = Array.from({ length: 2000 }, (_, i) => barnacle.pick(`s${i}`, ['share', 'dare'], otterWeights(log('dare', 'dare'), 0)));
    const shares = picks.filter((p) => p === 'share').length / picks.length;
    expect(shares).toBeGreaterThan(0.7);
    expect(shares).toBeLessThan(0.8);
  });
});
