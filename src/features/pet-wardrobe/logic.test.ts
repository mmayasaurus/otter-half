import { describe, expect, it } from 'vitest';
import type { ItemDef, OwnedItem } from '@/kits/pet-goods-kit';
import type { WearSlot } from '@/kits/pet-otter-kit';
import { dayLine, pendingCeremony, pronounLine, stageBefore, timelineRows, traitBand } from './about';
import { draftTo, effective, isDirty, renormalise, tryOn } from './draft';
import { duoMatches, matchesWorn } from './duo';
import { FIRST, SECOND } from './content';
import { cleanLookName, coatPatch, elsewhere, planOutfit, sameLook, suggestLookName } from './outfit';
import type { CoatPart } from './outfit';
import { SLOT_ORDER, canWear, countPieces, hiderOf, isNew, itemIndex, noPieces, piecesFor } from './own';
import type { Piece, Pieces, Worn } from './own';
import { surpriseLook } from './surprise';

const item = (id: string, slot: WearSlot, more: Partial<ItemDef> = {}): ItemDef => ({
  id, kind: 'wearable', name: id.toUpperCase(), blurb: '', rarity: 'common', sources: ['market'], wearable: { wearableId: id, slot }, ...more,
});
const ITEMS = [
  item('cap', 'head'), item('crown', 'head'), item('scarf', 'neck'), item('cape', 'body'), item('vest', 'body'), item('ring', 'tail'),
  item('lamp', 'held'), item('twin', 'neck', { duo: true }), item('half-a', 'neck', { duo: true, set: 'halves' }),
  item('half-b', 'held', { duo: true, set: 'halves' }), item('lost-art', 'head'), item('mixed-up', 'neck'),
  { ...item('rock', 'head'), kind: 'keepstone', wearable: undefined } as ItemDef,
];
const CATALOG = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const WEARABLES = Object.fromEntries(ITEMS.filter((i) => i.wearable && i.id !== 'lost-art').map((i) => [i.id, {
  slot: i.id === 'mixed-up' ? 'tail' as const : i.wearable!.slot, name: i.name, ...(i.id === 'cape' ? { hides: ['head' as const] } : {}),
}]));
let serial = 0;
const own = (itemId: string, owner = 'me', acquiredAt = 100, more: Partial<OwnedItem> = {}): OwnedItem =>
  ({ id: `o${serial++}`, itemId, owner, acquiredAt, via: 'market', ...more });
const wardrobe = (...ids: string[]): Pieces => piecesFor('me', ids.map((id) => own(id)), CATALOG, WEARABLES);
const INDEX = itemIndex(CATALOG);

describe('piecesFor', () => {
  it('takes mine and the Raft\'s, never the partner\'s, and lists every slot', () => {
    const p = piecesFor('me', [own('cap'), own('scarf', 'raft'), own('vest', 'you')], CATALOG, WEARABLES);
    expect(Object.keys(p)).toEqual([...SLOT_ORDER]);
    expect(p.head.map((x) => x.wearableId)).toEqual(['cap']);
    expect(p.neck[0]).toMatchObject({ wearableId: 'scarf', shared: true, name: 'SCARF' });
    expect(p.body).toEqual([]);
    expect(countPieces(p)).toBe(2);
  });
  it('skips unknown items, things that are not worn, unknown wearables and slot disagreements', () => {
    const said: string[] = [];
    const p = piecesFor('me', ['nope', 'rock', 'lost-art', 'mixed-up', 'toString'].map((id) => own(id)), CATALOG, WEARABLES, (m) => said.push(m));
    expect(countPieces(p)).toBe(0);
    expect(said).toHaveLength(2);
  });
  it('shows one piece per wearable: a gift first, then the earliest copy', () => {
    const gift = own('cap', 'me', 900, { giftedBy: 'you', note: 'for the wind' });
    const p = piecesFor('me', [own('cap', 'me', 50), gift, own('cap', 'raft', 10), own('scarf', 'me', 70), own('scarf', 'raft', 20)], CATALOG, WEARABLES);
    expect(p.head).toHaveLength(1);
    expect(p.head[0]).toMatchObject({ giftedBy: 'you', note: 'for the wind', acquiredAt: 900 });
    expect(p.neck[0]).toMatchObject({ acquiredAt: 20, shared: true });
  });
  it('sorts newest first, then by id', () => {
    const p = piecesFor('me', [own('twin', 'me', 5), own('scarf', 'me', 9), own('half-a', 'me', 5)], CATALOG, WEARABLES);
    expect(p.neck.map((x) => x.wearableId)).toEqual(['scarf', 'half-a', 'twin']);
  });
  it('answers canWear, isNew and what hides a slot', () => {
    const p = wardrobe('cap');
    expect(canWear(p, 'head', 'cap')).toBe(true);
    expect(canWear(p, 'neck', 'cap')).toBe(false);
    const piece = p.head[0] as Piece;
    expect(isNew(piece, piece.acquiredAt + 48 * 3_600_000 - 1)).toBe(true);
    expect(isNew(piece, piece.acquiredAt + 48 * 3_600_000)).toBe(false);
    expect(hiderOf({ body: 'cape', head: 'cap' }, 'head', WEARABLES)).toBe('cape');
    expect(hiderOf({ body: 'vest', head: 'cap' }, 'head', WEARABLES)).toBeUndefined();
  });
});

describe('the try-on draft', () => {
  const saved: Worn = { head: 'cap', neck: 'scarf' };
  it('puts a piece on, and taking it off again leaves nothing to save', () => {
    const on = tryOn(saved, {}, 'tail', 'ring');
    expect(on).toEqual({ tail: 'ring' });
    expect(effective(saved, on)).toEqual({ head: 'cap', neck: 'scarf', tail: 'ring' });
    expect(tryOn(saved, on, 'tail', 'ring')).toEqual({});
  });
  it('takes off what is saved, and putting it on again is clean', () => {
    const off = tryOn(saved, {}, 'head', 'cap');
    expect(off).toEqual({ head: null });
    expect(effective(saved, off)).toEqual({ neck: 'scarf' });
    expect(isDirty(off)).toBe(true);
    expect(isDirty(tryOn(saved, off, 'head', 'cap'))).toBe(false);
  });
  it('bare on an already bare slot changes nothing', () => {
    expect(tryOn(saved, {}, 'held', null)).toEqual({});
  });
  it('is measured again when the saved outfit changes underneath it', () => {
    const draft = { head: 'crown', tail: 'ring' };
    expect(renormalise({ head: 'crown' }, draft)).toEqual({ tail: 'ring' });
    expect(renormalise({ neck: 'twin' }, draft)).toBe(draft);
    expect(renormalise({}, { head: null })).toEqual({});
  });
  it('turns one outfit into another', () => {
    const target: Worn = { neck: 'twin', held: 'lamp' };
    const draft = draftTo(saved, target);
    expect(draft).toEqual({ head: null, neck: 'twin', held: 'lamp' });
    expect(effective(saved, draft)).toEqual(target);
  });
});

describe('planOutfit', () => {
  const names = { cap: 'Limpet Cap', scarf: 'Scarf' };
  it('writes only the slots that change, in slot order', () => {
    const plan = planOutfit({ held: 'lamp', head: 'cap', neck: 'scarf' }, { neck: 'scarf', tail: 'ring' }, wardrobe('cap', 'scarf', 'lamp'), names);
    expect(plan).toEqual({ equips: [['head', 'cap'], ['tail', null], ['held', 'lamp']], away: [] });
  });
  it('leaves the spot of a missing piece bare, names it and still plans the rest', () => {
    const plan = planOutfit({ head: 'cap', neck: 'scarf' }, { head: 'crown' }, wardrobe('scarf'), names);
    expect(plan.equips).toEqual([['head', null], ['neck', 'scarf']]);
    expect(plan.away).toEqual([{ slot: 'head', wearableId: 'cap', name: 'Limpet Cap' }]);
  });
  it('reports an unknown id without a name, and a piece filed under the wrong slot', () => {
    const plan = planOutfit({ head: 'from-the-future', tail: 'scarf' }, {}, wardrobe('scarf'), names);
    expect(plan.equips).toEqual([]);
    expect(plan.away).toEqual([{ slot: 'head', wearableId: 'from-the-future' }, { slot: 'tail', wearableId: 'scarf', name: 'Scarf' }]);
  });
  it('an empty outfit clears everything and an identical one writes nothing', () => {
    expect(planOutfit({}, { head: 'cap', held: 'lamp' }, wardrobe(), names).equips).toEqual([['head', null], ['held', null]]);
    expect(planOutfit({ head: 'cap' }, { head: 'cap' }, wardrobe('cap'), names)).toEqual({ equips: [], away: [] });
  });
  it('never complains about something that is already worn', () => {
    expect(planOutfit({ head: 'cap', neck: 'scarf' }, { head: 'cap' }, wardrobe('scarf'), names)).toEqual({ equips: [['neck', 'scarf']], away: [] });
    expect(elsewhere({ head: 'cap', neck: 'scarf' }, { head: 'cap' }, wardrobe())).toBe(1);
  });
});

describe('looks', () => {
  const coat: CoatPart = { coat: 'kelp', muzzle: 'cream', eyes: 'round', whiskers: 'short', cheeks: 'none' };
  it('compares outfits and coats', () => {
    expect(sameLook({ worn: { head: 'cap' } }, { worn: { head: 'cap', neck: undefined } })).toBe(true);
    expect(sameLook({ worn: { head: 'cap' } }, { worn: {} })).toBe(false);
    expect(sameLook({ worn: {}, coat }, { worn: {} })).toBe(false);
    expect(sameLook({ worn: {}, coat }, { worn: {}, coat: { ...coat } })).toBe(true);
    expect(sameLook({ worn: {}, coat }, { worn: {}, coat: { ...coat, eyes: 'sleepy' } })).toBe(false);
  });
  it('patches only the coat fields that differ', () => {
    expect(coatPatch(coat, coat)).toEqual({});
    expect(coatPatch({ ...coat, coat: 'ember', cheeks: 'blush' }, coat)).toEqual({ coat: 'ember', cheeks: 'blush' });
  });
  it('tidies names', () => {
    expect(cleanLookName('  Fog \n\t  Formal\u0007 ')).toBe('Fog Formal');
    expect(cleanLookName('\u0000 \u0007')).toBe('');
    expect(cleanLookName('x'.repeat(30))).toBe('x'.repeat(24));
    expect(Array.from(cleanLookName('🦦'.repeat(30)))).toHaveLength(24);
    expect(cleanLookName(`${'y'.repeat(23)} z`)).toBe('y'.repeat(23));
  });
  it('suggests the same name for the same seed, from both lists', () => {
    expect(suggestLookName('a:0:2026-01-01')).toBe(suggestLookName('a:0:2026-01-01'));
    const names = Array.from({ length: 200 }, (_, i) => suggestLookName(`s${i}`));
    expect(new Set(names).size).toBeGreaterThan(80);
    for (const n of names) expect(FIRST.some((f) => SECOND.some((s) => n === `${f} ${s}`))).toBe(true);
  });
});

describe('surpriseLook', () => {
  const all = wardrobe('cap', 'crown', 'scarf', 'cape', 'vest', 'ring', 'lamp', 'half-a');
  const seeds = Array.from({ length: 300 }, (_, i) => `me:2026-03-01:${i}`);
  it('gives the same outfit for the same seed and only ever uses pieces I can wear', () => {
    for (const seed of seeds) {
      const look = surpriseLook(all, {}, seed);
      expect(surpriseLook(all, {}, seed)).toEqual(look);
      for (const slot of SLOT_ORDER) if (look[slot]) expect(canWear(all, slot, look[slot]!)).toBe(true);
    }
  });
  it('never spends a hat under a hood and fills at least two spots', () => {
    for (const seed of seeds) {
      const look = surpriseLook(all, {}, seed);
      if (look.body === 'cape') expect(look.head).toBeUndefined();
      expect(Object.keys(look).length).toBeGreaterThanOrEqual(2);
    }
  });
  it('differs from what is on whenever there are two pieces, however small the wardrobe', () => {
    for (const mine of [all, wardrobe('cap', 'crown'), wardrobe('cap', 'scarf'), wardrobe('cap', 'cape')]) {
      for (const seed of seeds) {
        const current = surpriseLook(mine, {}, seed);
        expect(surpriseLook(mine, current, seed)).not.toEqual(current);
      }
    }
  });
  it('winks at the partner only with something I have', () => {
    const theirs: Worn = { held: 'half-b', neck: 'twin' };
    const index = INDEX;
    let winks = 0;
    for (const seed of seeds) {
      const look = surpriseLook(all, {}, seed, theirs, index);
      expect(Object.values(look)).not.toContain('twin');
      expect(Object.values(look)).not.toContain('half-b');
      if (look.neck === 'half-a') winks++;
    }
    expect(winks).toBeGreaterThan(60);
  });
  it('has nothing to offer from an empty wardrobe, and one piece from a wardrobe of one', () => {
    expect(surpriseLook(noPieces(), {}, 'x')).toEqual({});
    expect(surpriseLook(wardrobe('ring'), { tail: 'ring' }, 'x')).toEqual({ tail: 'ring' });
  });
});

describe('duoMatches', () => {
  it('matches the same item, or halves of one set in different slots', () => {
    expect(duoMatches({ neck: 'twin' }, { neck: 'twin' }, INDEX)).toEqual([{ slotA: 'neck', slotB: 'neck', itemA: 'twin', itemB: 'twin' }]);
    expect(duoMatches({ neck: 'half-a' }, { held: 'half-b' }, INDEX)).toEqual([{ slotA: 'neck', slotB: 'held', itemA: 'half-a', itemB: 'half-b' }]);
  });
  it('ignores ordinary items, strangers and different sets', () => {
    expect(duoMatches({ head: 'cap' }, { head: 'cap' }, INDEX)).toEqual([]);
    expect(duoMatches({ neck: 'twin' }, { held: 'half-b' }, INDEX)).toEqual([]);
    expect(duoMatches({ neck: 'unheard-of' }, { neck: 'unheard-of' }, INDEX)).toEqual([]);
  });
  it('uses each slot once and mirrors', () => {
    const a: Worn = { neck: 'half-a', held: 'half-b' };
    const b: Worn = { held: 'half-b' };
    const ab = duoMatches(a, b, INDEX);
    expect(ab).toHaveLength(1);
    const ba = duoMatches(b, a, INDEX);
    expect(ba.map((m) => ({ slotA: m.slotB, slotB: m.slotA, itemA: m.itemB, itemB: m.itemA }))).toEqual(ab);
    expect(duoMatches(a, a, INDEX)).toHaveLength(2);
  });
  it('knows which pieces would match', () => {
    expect(matchesWorn('half-a', { held: 'half-b' }, INDEX)).toBe(true);
    expect(matchesWorn('cap', { head: 'cap' }, INDEX)).toBe(false);
  });
});

describe('about', () => {
  const DAY = 86_400_000;
  it('shows a recent stage on the first visit and lets an old one rest', () => {
    expect(pendingCeremony(1, 1000, undefined, 1000 + 7 * DAY - 1)).toEqual({ show: 'paddler', mark: 1 });
    expect(pendingCeremony(1, 1000, undefined, 1000 + 7 * DAY)).toEqual({ show: null, mark: 1 });
    expect(pendingCeremony(2, undefined, undefined, 5)).toEqual({ show: null, mark: 2 });
    expect(pendingCeremony(0, 1000, undefined, 1000)).toEqual({ show: null, mark: 0 });
  });
  it('shows the current stage after a rise, or after several at once, and then nothing', () => {
    expect(pendingCeremony(1, 1, 0, 99 * DAY)).toEqual({ show: 'paddler', mark: 1 });
    expect(pendingCeremony(4, 1, 1, 2)).toEqual({ show: 'raftmate', mark: 4 });
    expect(pendingCeremony(4, 1, 4, 2)).toEqual({ show: null, mark: null });
    expect(pendingCeremony(2, 1, 3, 2)).toEqual({ show: null, mark: null });
  });
  it('lists the stages reached so far, with the dates it has', () => {
    const rows = timelineRows({ stage: 'pocketer', bornAt: 10, stageAt: { fluff: 99, pocketer: 30 } });
    expect(rows.map((r) => [r.stage, r.at])).toEqual([['fluff', 10], ['paddler', undefined], ['pocketer', 30]]);
    expect(timelineRows({ stage: 'fluff', bornAt: 10 })).toHaveLength(1);
  });
  it('writes dates with the year only when it is another year', () => {
    const at = new Date(2026, 2, 11, 12).getTime();
    expect(dayLine(at, new Date(2026, 11, 1).getTime())).toBe('11 March');
    expect(dayLine(at, new Date(2027, 0, 1).getTime())).toBe('11 March 2026');
  });
  it('puts every trait value in its band', () => {
    expect([0, 39, 40, 59, 60, 79, 80, 100, Number.NaN].map(traitBand)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 1]);
  });
  it('reads pronouns out plainly', () => {
    expect(pronounLine({ subject: 'they', object: 'them', possessive: 'their' }, 'Kombu')).toBe('they / them');
    expect(pronounLine({ subject: 'they', object: 'them', possessive: 'their', nameOnly: true }, 'Kombu')).toBe('just Kombu');
  });
  it('knows the stage before', () => {
    expect(stageBefore('keystone')).toBe('raftmate');
    expect(stageBefore('fluff')).toBe('fluff');
  });
});
