import { describe, expect, it } from 'vitest';
import { actionsFor, availability, fingerprint, partnerHasIt, purchasable, shownWishes } from './availability';
import { TEST_CATALOG, def, makeCtx, slots } from './testing';

describe('availability', () => {
  const ctx = makeCtx({ tables: [slots('scarf', 'dish'), slots('stool')], myWishes: ['hat', 'pair'], partnerWishes: ['hat', 'lamp'] });
  it('finds each of the six places', () => {
    expect(availability(def('feather'), ctx)).toEqual({ kind: 'unsold' });
    expect(availability(def('stone'), ctx)).toEqual({ kind: 'unsold' });
    expect(availability(undefined, ctx)).toEqual({ kind: 'unsold' });
    expect(availability(def('scarf'), ctx)).toEqual({ kind: 'table', page: 0 });
    expect(availability(def('stool'), ctx)).toEqual({ kind: 'table', page: 1 });
    expect(availability(def('throw'), ctx)).toEqual({ kind: 'away' });
  });
  it('puts staples before tables and the Pearl shelf before wishes', () => {
    expect(availability(def('dish'), ctx)).toEqual({ kind: 'staple' });
    expect(availability(def('pair'), ctx)).toEqual({ kind: 'pearl' });
  });
  it('says who a kept thing is kept for', () => {
    expect(availability(def('hat'), ctx)).toEqual({ kind: 'held', by: ['me', 'partner'] });
    expect(availability(def('lamp'), ctx)).toEqual({ kind: 'held', by: ['partner'] });
    expect(availability(def('lamp'), { ...ctx, myWishes: ['lamp'], partnerWishes: [] })).toEqual({ kind: 'held', by: ['me'] });
  });
  it('knows what can be bought', () => {
    expect(purchasable({ kind: 'away' })).toBe(false);
    expect(purchasable({ kind: 'unsold' })).toBe(false);
    expect(purchasable({ kind: 'held', by: ['me'] })).toBe(true);
  });
});

describe('actionsFor', () => {
  it('follows the matrix', () => {
    const ctx = makeCtx();
    expect(actionsFor(def('scarf'), undefined, ctx)).toEqual({ forMe: 'buy', forRaft: 'no', gift: 'yes', heart: 'add', currency: 'shells', price: 30 });
    expect(actionsFor(def('stool'), undefined, ctx)).toMatchObject({ forMe: 'buy', forRaft: 'buy', gift: 'yes', heart: 'add' });
    expect(actionsFor(def('throw'), undefined, ctx)).toMatchObject({ forMe: 'no', forRaft: 'buy', gift: 'yes', heart: 'add' });
    expect(actionsFor(def('pair'), undefined, ctx)).toEqual({ forMe: 'no', forRaft: 'buy', gift: 'no', heart: 'no', currency: 'pearls', price: 6 });
    for (const id of ['feather', 'paper', 'stone']) {
      expect(actionsFor(def(id), undefined, ctx)).toMatchObject({ forMe: 'no', forRaft: 'no', gift: 'no', heart: 'no' });
    }
    expect(actionsFor(undefined, undefined, ctx).forMe).toBe('no');
  });
  it('treats owned things by kind', () => {
    const ctx = makeCtx({ owned: ['scarf@a', 'stool@a', 'throw@raft', 'pair@raft'] });
    expect(actionsFor(def('scarf'), undefined, ctx)).toMatchObject({ forMe: 'owned', gift: 'yes', heart: 'no' });
    expect(actionsFor(def('stool'), undefined, ctx)).toMatchObject({ forMe: 'another', forRaft: 'buy', heart: 'no' });
    expect(actionsFor(def('throw'), undefined, ctx)).toMatchObject({ forRaft: 'owned', heart: 'no' });
    expect(actionsFor(def('pair'), undefined, ctx).forRaft).toBe('owned');
    expect(actionsFor(def('pair'), undefined, makeCtx({ owned: ['pair@b'] })).forRaft).toBe('owned');
  });
  it('counts every colour on its own', () => {
    const ctx = makeCtx({ owned: ['ribbon#moss@a', 'ribbon#coral@b'] });
    expect(actionsFor(def('ribbon'), 'moss', ctx)).toMatchObject({ forMe: 'owned', gift: 'yes' });
    expect(actionsFor(def('ribbon'), 'coral', ctx)).toMatchObject({ forMe: 'buy', gift: 'no' });
    expect(actionsFor(def('ribbon'), undefined, ctx)).toMatchObject({ forMe: 'buy', gift: 'yes' });
    expect(partnerHasIt(def('ribbon'), 'coral', ctx)).toBe(true);
    expect(partnerHasIt(def('ribbon'), 'moss', ctx)).toBe(false);
  });
  it('lets decor the partner has be given again', () => {
    expect(actionsFor(def('stool'), undefined, makeCtx({ owned: ['stool@b'] })).gift).toBe('yes');
  });
  it('says why a buy is not possible right now', () => {
    expect(actionsFor(def('hat'), undefined, makeCtx({ online: false })).blocked).toBe('offline');
    expect(actionsFor(def('hat'), undefined, makeCtx({ wallet: { shells: 26, pearls: 0 } }))).toMatchObject({ blocked: 'funds', short: 34 });
    expect(actionsFor(def('hat'), undefined, makeCtx({ wallet: { shells: 60, pearls: 0 } })).blocked).toBeUndefined();
    expect(actionsFor(def('pair'), undefined, makeCtx({ wallet: { shells: 999, pearls: 4 } }))).toMatchObject({ blocked: 'funds', short: 2 });
    expect(actionsFor(def('hat'), undefined, makeCtx({ tables: [] }))).toMatchObject({ blocked: 'away', heart: 'no' });
  });
  it('has no gifts without a partner, but hearts still work', () => {
    expect(actionsFor(def('hat'), undefined, makeCtx({ partner: null }))).toMatchObject({ gift: 'no', heart: 'add', forMe: 'buy' });
  });
  it('always lets a heart be taken back', () => {
    expect(actionsFor(def('hat'), undefined, makeCtx({ myWishes: ['hat'], tables: [] })).heart).toBe('remove');
    expect(actionsFor(def('hat'), undefined, makeCtx({ myWishes: ['hat'], owned: ['hat@a'] })).heart).toBe('remove');
  });
});

describe('wish lists', () => {
  it('hides unknown things and wearables the owner has', () => {
    const { owns } = makeCtx({ owned: ['hat@b', 'stool@b', 'scarf@a'] });
    expect(shownWishes(['hat', 'stool', 'nobody', 'scarf'], 'b', TEST_CATALOG, owns)).toEqual(['stool', 'scarf']);
  });
  it('fingerprints without caring about order', () => {
    expect(fingerprint(['b', 'a'])).toBe(fingerprint(['a', 'b']));
    expect(fingerprint([])).toBe('');
  });
});
