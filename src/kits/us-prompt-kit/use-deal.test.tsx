// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANN, BEN, NOW, TODAY, actAs, db, hook, mount, reset, tick, unmount, until } from './testing/fake';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });      // a busy machine is not a failure
vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
vi.mock('@/core/services', async () => (await import('./testing/fake')).services);

const { useDeal } = await import('./use-deal');
const { useCustomPrompts, useDepthDial, useDivePact, useRetired, useTopicSwitches } = await import('./hooks');
const { allowedForMe, dealOne, listPrompts, markSeen, packAvailability, listPacks, retire, swap, unretire } = await import('./local');
const { loadPrompt, prepare } = await import('./store');
const { baseId } = await import('./deals');

type Any = Record<string, never>;
const shard = 'us-prompt-kit.deals.2026-12';
const ref = { scope: 'test', day: TODAY };
const daily = { seed: 'seed-1', kind: 'daily' as const, maxDepth: 3 as const };
const kitchen = { seed: 'k1', packs: ['deck-kitchen-table'], maxDepth: 2 as const };
const data = (coll: string, id: string): Any => (db.get(coll, id)?.data ?? {}) as Any;

/** Open a slot on someone's phone; returns the live deal. */
async function open(who: typeof ANN, opts: Parameters<typeof useDeal>[1], at = ref) {
  actAs(who);
  const deal = await hook(() => useDeal(at, opts));
  await until(() => deal.now.status !== 'loading', 'the deal');
  return deal;
}

beforeEach(() => {
  reset();
  actAs(ANN);
});
afterEach(unmount);

describe('useDeal', () => {
  it('deals once, and the partner reads the very same card', async () => {
    const a = await open(ANN, daily);
    const first = a.now.cards[0]!.prompt;
    expect(a.now).toMatchObject({ status: 'ready', slot: `test.${TODAY}`, recycled: false });
    const b = await open(BEN, { ...daily, seed: 'something-else' });
    expect(b.now.cards[0]!.prompt).toEqual(first);
    expect(db.list(shard).length).toBe(1);
  });

  it('is idle without options and never creates anything', async () => {
    const a = await open(ANN, null);
    expect(a.now.status).toBe('idle');
    expect(db.list(shard)).toEqual([]);
  });

  it('tolerates a null ref and a signed-out phone', async () => {
    const none = await hook(() => useDeal(null, daily));
    expect(none.now).toMatchObject({ status: 'idle', cards: [], slot: '' });
    expect(none.now.swap(0)).toBe('none-left');
    actAs(null);
    const out = await hook(() => useDeal(ref, daily));
    expect(out.now.cards).toEqual([]);
  });

  it('swaps three times, logs what it passed on, then stops', async () => {
    const a = await open(ANN, daily);
    const seen = [a.now.cards[0]!.prompt.id];
    for (let i = 0; i < 3; i += 1) {
      tick();
      await act(async () => void expect(a.now.swap(0)).toBe('swapped'));
      seen.push(a.now.cards[0]!.prompt.id);
    }
    expect(new Set(seen).size).toBe(4);
    expect(a.now.cards[0]!.swapsLeft).toBe(0);
    expect(a.now.swap(0)).toBe('none-left');
    expect(seen.map((id) => data('us-prompt-kit.seen', id).kind)).toEqual(['passed', 'passed', 'passed', 'shown']);
  });

  it('with markOnDeal: false only the cards somebody saw are used up, whichever phone says so', async () => {
    const evening = { seed: 'eve', packs: ['deck-low-tide'], maxDepth: 2 as const, minutes: 10 as const, markOnDeal: false };
    const seenIds = () => db.list('us-prompt-kit.seen').map((d) => [d.id, (d.data as Any).kind]);
    const a = await open(ANN, evening);
    const ids = a.now.cards.map((c) => c.prompt.id);
    expect(ids).toHaveLength(5);
    expect(seenIds()).toEqual([]);
    await act(async () => a.now.markShown(0));
    const first = db.get('us-prompt-kit.seen', ids[0]!);
    const b = await open(BEN, null);                               // reads only, and knows it from the deal
    tick();
    await act(async () => { b.now.markShown(0); b.now.markShown(1); b.now.markShown(99); });
    expect(db.get('us-prompt-kit.seen', ids[0]!)).toBe(first);
    expect(seenIds().sort()).toEqual([[ids[0], 'shown'], [ids[1], 'shown']].sort());
    tick();
    await act(async () => void expect(b.now.swap(1)).toBe('swapped'));
    expect(data('us-prompt-kit.seen', ids[1]!).kind).toBe('passed');
    expect(db.list('us-prompt-kit.seen')).toHaveLength(2);
  });

  it('a written question that never came up in a session stays in the queue', async () => {
    await prepare(['deck-low-tide']);
    await db.set('us-prompt-kit.custom', 'q1', { text: 'What did you nearly tell me today?', by: 'ben', for: 'ann', depth: 2, topics: [], createdAt: 1 });
    let deal: Awaited<ReturnType<typeof open>> | undefined;
    let at = -1;
    for (let i = 0; i < 30 && at < 0; i += 1) {
      deal = await open(ANN, { seed: `s${i}`, packs: ['deck-low-tide'], maxDepth: 2, minutes: 10, mix: { custom: true }, markOnDeal: false }, { scope: `c${i}`, day: TODAY });
      at = deal.now.cards.findIndex((c) => c.source === 'custom');
    }
    expect(at).toBeGreaterThan(0);
    expect(data('us-prompt-kit.custom', 'q1').usedAt).toBeUndefined();
    await act(async () => deal!.now.markShown(at));
    expect(data('us-prompt-kit.custom', 'q1').usedSlot).toBe(deal!.now.slot);
  });

  it('lists the cards of a loaded pack', async () => {
    await prepare(['checkin-close']);
    const pack = listPacks().find((p) => p.id === 'checkin-close')!;
    expect(listPrompts('checkin-close')).toHaveLength(pack.count);
    expect(listPrompts('checkin-close').every((p) => p.pack === 'checkin-close')).toBe(true);
    expect(listPrompts('no-such-pack')).toEqual([]);
  });

  it('a card held by the partner cannot be swapped, until it is released', async () => {
    await open(ANN, daily);
    const b = await open(BEN, daily);
    await act(async () => b.now.hold(0));
    const a = await open(ANN, daily);
    expect(a.now.cards[0]!.held).toBe(true);
    expect(a.now.swap(0)).toBe('held');
    const again = await open(BEN, daily);
    await act(async () => again.now.release(0));
    expect(again.now.cards[0]!.held).toBe(false);
  });

  it('taking an answer back keeps the question, even when an older swap arrives late', async () => {
    const b = await open(BEN, daily);
    const mine = b.now.cards[0]!.prompt.id;
    tick();
    await act(async () => b.now.hold(0));
    // Ann swapped while offline, not knowing that Ben had answered
    const other = (await loadPrompt('ds-001'))!;
    tick();
    const slot = b.now.slot;
    await act(async () => void await db.set(shard, `${slot}.s0.1.a`, { k: 'swap', slot, index: 0, at: NOW + 1500, replaces: mine, card: { prompt: other, source: 'pack' } }));
    expect(b.now.cards[0]).toMatchObject({ held: true, prompt: { id: mine } });
    tick();
    await act(async () => b.now.release(0));
    expect(b.now.cards[0]).toMatchObject({ held: false, swapsLeft: 3, prompt: { id: mine } });
    tick();
    await act(async () => b.now.hold(0));
    expect(b.now.cards[0]).toMatchObject({ held: true, prompt: { id: mine } });
    await act(async () => b.now.release(0));
    tick();
    await act(async () => void expect(b.now.swap(0)).toBe('swapped'));
    expect(b.now.cards[0]!.prompt.id).not.toBe(mine);
  });

  it('says why a card is covered: a topic, my dial, or a goodbye with nothing left to swap in', async () => {
    const closing = { seed: 'c', packs: ['checkin-close'], maxDepth: 2 as const };
    await prepare(['checkin-close']);
    const a = await open(ANN, closing);
    const now0 = a.now.cards[0]!.prompt.id;
    await act(async () => { for (let i = 1; i <= 6; i += 1) if (`cc-00${i}` !== now0) retire(`cc-00${i}`); });
    await act(async () => a.now.retire(0));
    expect(a.now.cards[0]).toMatchObject({ veiled: true, veiledFor: 'retired', held: false });
    await act(async () => a.now.unveil(0));
    expect(a.now.cards[0]!.veiled).toBe(false);
    expect(a.now.cards[0]).not.toHaveProperty('veiledFor');
    // Ben answers a Wade card; Ann's dial goes to Splash, then she mutes the topic as well
    const at = { scope: 'why', day: TODAY };
    const wade = (await loadPrompt('kt-001'))!;
    actAs(BEN);
    await db.set(shard, `why.${TODAY}.b.b`, { k: 'base', slot: `why.${TODAY}`, at: 1, seed: 's', cap: 2, recycled: false, cards: [{ prompt: wade, source: 'pack' }], madeWith: { setting: 'any', packs: ['deck-kitchen-table'] } });
    const b = await open(BEN, null, at);
    await act(async () => b.now.hold(0));
    actAs(ANN);
    await db.set('us-prompt-kit.dials', 'ann', { depth: 1, at: 1 });
    const deeper = await open(ANN, null, at);
    expect(deeper.now.cards[0]).toMatchObject({ held: true, veiled: true, veiledFor: 'depth' });
    await act(async () => void await db.set('us-prompt-kit.mutes', 'ann', { tags: { home: true } }, { private: true }));
    expect(deeper.now.cards[0]!.veiledFor).toBe('topic');
  });

  it('quietly replaces a card on a topic this phone has muted, and shows only the replacement', async () => {
    const a = await open(ANN, kitchen);
    const dealt = a.now.cards[0]!.prompt;
    expect(dealt.topics).toContain('home');
    actAs(BEN);
    const topics = await hook(() => useTopicSwitches());
    await act(async () => topics.now.muteQuietly('home', true));
    const shown: string[] = [];
    function Probe(): null {
      const d = useDeal(ref, null);
      if (d.cards[0]) shown.push(d.cards[0].prompt.id);
      return null;
    }
    await mount(<Probe />);
    await until(() => shown.length > 0, 'a replacement');
    expect(shown).not.toContain(dealt.id);
    const back = await open(ANN, null);
    expect(back.now.cards[0]!.prompt.id).toBe(shown.at(-1));
    // nothing Ann can read says why: her view of the mutes is empty, and the swap looks like any other
    expect(db.list('us-prompt-kit.mutes')).toEqual([]);
    expect(JSON.stringify(db.list(shard))).not.toMatch(/mute|auto/i);
  });

  it('keeps to what the dealing phone ruled out when the other phone swaps', async () => {
    await prepare(['deck-kitchen-table']);
    const pool = { seed: 'x', packs: ['deck-kitchen-table'], maxDepth: 2 as const, forms: ['text' as const] };
    const ids: string[] = [];
    for (let p = dealOne(pool); p; p = dealOne({ ...pool, exclude: ids })) ids.push(p.id);
    const allowed = ids.slice(0, 2);
    await open(ANN, { ...pool, exclude: ids.slice(2) });
    const b = await open(BEN, null);
    const first = b.now.cards[0]!.prompt.id;
    tick();
    await act(async () => void b.now.swap(0));
    const second = b.now.cards[0]!.prompt.id;
    expect([first, second].every((id) => allowed.includes(id))).toBe(true);
  });

  it('veils a held card on a muted topic instead of replacing it', async () => {
    const a = await open(ANN, kitchen);
    await act(async () => a.now.hold(0));
    actAs(BEN);
    const topics = await hook(() => useTopicSwitches());
    await act(async () => topics.now.muteQuietly('home', true));
    const b = await open(BEN, null);
    expect(b.now.cards[0]).toMatchObject({ held: true, veiled: true });
    await act(async () => b.now.unveil(0));
    expect(b.now.cards[0]!.veiled).toBe(false);
  });

  it('never covers a card I answered myself, nor one that was retired after someone answered', async () => {
    const a = await open(ANN, kitchen);
    await act(async () => a.now.hold(0));
    await act(async () => a.now.retire(0));
    expect(a.now.cards[0]).toMatchObject({ held: true, veiled: false });
    const topics = await hook(() => useTopicSwitches());
    await act(async () => topics.now.muteQuietly('home', true));
    const again = await open(ANN, null);
    expect(again.now.cards[0]!.veiled).toBe(false);
    const b = await open(BEN, null);
    expect(b.now.cards[0]).toMatchObject({ held: true, veiled: false });
  });

  it('retires a card for both, swaps it, and brings it back', async () => {
    const a = await open(ANN, daily);
    const gone = a.now.cards[0]!.prompt;
    tick();
    await act(async () => a.now.retire(0));
    expect(a.now.cards[0]!.prompt.id).not.toBe(gone.id);
    expect(allowedForMe(gone)).toBe(false);
    const list = await hook(() => useRetired());
    expect(list.now.map((r) => r.id)).toEqual([gone.id]);
    await act(async () => unretire(gone.id));
    expect(list.now).toEqual([]);
    expect(allowedForMe(gone, { cap: 3 })).toBe(true);
  });

  it('is empty when everything is filtered away, and writes nothing', async () => {
    const a = await open(ANN, { seed: 's', packs: ['deck-mischief'], maxDepth: 1, forms: ['photo'] });
    expect(a.now).toMatchObject({ status: 'empty', cards: [] });
    expect(db.list(shard)).toEqual([]);
  });

  it('deals a session, and surfacing makes the rest light without touching held cards', async () => {
    for (const m of [ANN, BEN]) {
      actAs(m);
      const dial = await hook(() => useDepthDial());
      await act(async () => dial.now.setMine(3));
    }
    const a = await open(ANN, { seed: 's1', packs: ['deck-low-tide', 'deck-weather-report'], maxDepth: 3, minutes: 25 });
    expect(a.now.cards.length).toBeGreaterThan(5);
    expect(a.now.cards.some((c) => c.prompt.depth === 3)).toBe(true);
    const deep = a.now.cards.find((c) => c.prompt.depth === 3)!;
    await act(async () => a.now.hold(deep.index));
    tick();
    await act(async () => a.now.surfaceFrom(0));
    for (const c of a.now.cards) if (c.index !== deep.index) expect(c.prompt.depth).toBeLessThanOrEqual(2);
    expect(a.now.cards[deep.index]!.prompt.id).toBe(deep.prompt.id);
    expect(new Set(a.now.cards.map((c) => c.prompt.id)).size).toBe(a.now.cards.length);
  });

  it('two proposals from two phones resolve to one card', async () => {
    const a = await open(ANN, daily);
    const mine = a.now.cards[0]!.prompt.id;
    const doc = db.list(shard)[0]!;
    actAs(BEN);
    await db.set(shard, baseId(`test.${TODAY}`, 'b'), { ...(doc.data as object), at: 5 });
    const b = await open(BEN, daily);
    const ann = await open(ANN, daily);
    expect(b.now.cards[0]!.prompt.id).toBe(ann.now.cards[0]!.prompt.id);
    expect(ann.now.cards[0]!.prompt.id).toBe(mine);
  });
});

describe('consent hooks', () => {
  it('meet at the shallower dial, and only the joint state is offered', async () => {
    const a = await hook(() => useDepthDial());
    await act(async () => a.now.setMine(3));
    expect(a.now).toMatchObject({ mine: 3, effective: 2 });
    actAs(BEN);
    const b = await hook(() => useDepthDial());
    expect(b.now).toMatchObject({ mine: 2, effective: 2 });
    expect(Object.keys(b.now).sort()).toEqual(['effective', 'mine', 'setMine']);
  });

  it('opens a topic only when both switched it on', async () => {
    const a = await hook(() => useTopicSwitches());
    await act(async () => a.now.setMine('money', true));
    expect([a.now.mine('money'), a.now.isOn('money')]).toEqual([true, false]);
    actAs(BEN);
    const b = await hook(() => useTopicSwitches());
    expect(b.now.mine('money')).toBe(false);
    await act(async () => b.now.setMine('money', true));
    expect(b.now.isOn('money')).toBe(true);
    await prepare('deck');
    expect(packAvailability(listPacks('deck').find((p) => p.needs === 'money')!).open).toBe(true);
    await act(async () => b.now.muteQuietly('money', true));
    expect(packAvailability(listPacks('deck').find((p) => p.needs === 'money')!)).toMatchObject({ open: false, reason: 'topic' });
  });

  it('agrees to a Dive only when both chose it, and either can withdraw', async () => {
    const slot = `test.${TODAY}`;
    const a = await hook(() => useDivePact(slot, 'two-phones'));
    await act(async () => a.now.setMine(true));
    expect(a.now).toMatchObject({ mine: true, agreed: false });
    actAs(BEN);
    const b = await hook(() => useDivePact(slot, 'two-phones'));
    expect(b.now).toMatchObject({ mine: false, agreed: false });
    await act(async () => b.now.setMine(true));
    expect(b.now.agreed).toBe(true);
    await act(async () => b.now.clear());
    expect(b.now.agreed).toBe(false);
  });
});

describe('written questions', () => {
  const good = 'Where shall we go when it stops raining?';
  it('reach the partner as a count, are dealt on a custom day and marked as used', async () => {
    actAs(BEN);
    const b = await hook(() => useCustomPrompts());
    let id = '';
    await act(async () => { id = await b.now.add(good, { for: 'ann', depth: 1 }); });
    expect(b.now.mine).toHaveLength(1);
    actAs(ANN);
    const a = await hook(() => useCustomPrompts());
    expect(a.now).toMatchObject({ mine: [], theirsWaiting: 1 });
    expect(JSON.stringify(a.now)).not.toContain('raining');
    expect(await loadPrompt(`cu.${id}`)).toBeUndefined();
    let found: string | undefined;
    for (let i = 20; i <= 31 && !found; i += 1) {
      const deal = await open(ANN, { ...daily, mix: { custom: true } }, { scope: 'c', day: `2026-12-${i}` });
      if (deal.now.cards[0]!.source === 'custom') {
        found = deal.now.cards[0]!.prompt.text;
        expect(deal.now.cards[0]).toMatchObject({ askedBy: 'ben', askedFor: 'ann' });
      }
    }
    expect(found).toBe(good);
    const after = await hook(() => useCustomPrompts());
    expect(after.now.theirsWaiting).toBe(0);
    expect((await loadPrompt(`cu.${id}`))?.text).toBe(good);
    actAs(BEN);
    const later = await hook(() => useCustomPrompts());
    expect(later.now.mine[0]!.usedAt).toBeGreaterThan(0);
    await expect(later.now.remove(id)).rejects.toThrow(/already been dealt/);
  });

  it('go back to waiting when the other phone\'s deal wins the slot', async () => {
    const who = await hook(() => useCustomPrompts());
    let id = '';
    await act(async () => { id = await who.now.add(good, { for: 'ben', depth: 1 }); });
    let at = ref;
    let deal = await open(ANN, null, at);
    for (let i = 20; i <= 31 && deal.now.cards[0]?.source !== 'custom'; i += 1) {
      at = { scope: 'c', day: `2026-12-${i}` };
      deal = await open(ANN, { ...daily, mix: { custom: true } }, at);
    }
    expect(deal.now.cards[0]!.source).toBe('custom');
    const slot = deal.now.slot;
    expect(data('us-prompt-kit.custom', id)).toMatchObject({ usedSlot: slot });
    // Ben was offline, dealt something else for the same day and has already answered it
    const other = (await loadPrompt('ds-001'))!;
    actAs(BEN);
    await act(async () => {
      await db.set(shard, `${slot}.b.b`, { ...data(shard, `${slot}.b.a`), at: 1, cards: [{ prompt: other, source: 'pack' }] });
      await db.set(shard, `${slot}.h0.b`, { k: 'hold', slot, index: 0, at: 2, promptId: other.id });
    });
    const after = await open(ANN, null, at);
    expect(after.now.cards[0]!.prompt.id).toBe('ds-001');
    await until(() => data('us-prompt-kit.custom', id).usedAt === undefined, 'the question to be waiting again');
    expect(data('us-prompt-kit.custom', id)).not.toHaveProperty('usedSlot');
    expect(data('us-prompt-kit.custom', id)).not.toHaveProperty('passedAt');
  });

  it('checks length, author and the cap of fifty', async () => {
    const a = await hook(() => useCustomPrompts());
    await expect(a.now.add('short', { for: 'both', depth: 1 })).rejects.toThrow();
    let id = '';
    await act(async () => { for (let i = 0; i < 50; i += 1) id = await a.now.add(`${good} ${i}`, { for: 'both', depth: 1 }); });
    await expect(a.now.add(good, { for: 'both', depth: 1 })).rejects.toThrow(/full/);
    await act(async () => a.now.edit(id, { text: 'A better way of asking it?', depth: 2 }));
    expect(a.now.mine.find((c) => c.id === id)).toMatchObject({ text: 'A better way of asking it?', depth: 2 });
    actAs(BEN);
    const b = await hook(() => useCustomPrompts());
    await expect(b.now.remove(id)).rejects.toThrow(/author/);
    actAs(ANN);
    const again = await hook(() => useCustomPrompts());
    await act(async () => again.now.remove(id));
    expect(again.now.mine).toHaveLength(49);
  });
});

describe('local dealing', () => {
  it('deals, swaps to something no deeper, and respects the seen log', async () => {
    await prepare('daily');
    const one = dealOne(daily)!;
    expect(dealOne(daily)).toEqual(one);
    const other = swap(one, daily)!;
    expect(other.id).not.toBe(one.id);
    expect(other.depth).toBeLessThanOrEqual(one.depth);
    markSeen(one.id, 'solo');
    expect(dealOne(daily)!.id).not.toBe(one.id);
  });
});
