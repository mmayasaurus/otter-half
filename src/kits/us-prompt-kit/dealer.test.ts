import { beforeAll, describe, expect, it } from 'vitest';
import { PACKS, loadPack } from './content';
import { dealCap } from './consent';
import { addDays, isoWeekKey, weekday } from './days';
import {
  arcFor, customAsPrompt, dealBase, dealDaily, eligibleCustom, eligiblePrompts, freshness, isEligible, isSwimDay, pickOne,
  pickSession, pickSwap, weekPlan,
} from './dealer';
import type { Pool } from './dealer';
import { DAY, NOW, input, pool, prompt } from './fixtures';
import type { CustomPrompt, DealInput, DealOptions, DealtCardData, Depth, LocalDay, Prompt } from './types';

let real: Pool;
beforeAll(async () => {
  const defs = await Promise.all(PACKS.map((p) => loadPack(p.id)));
  real = { packs: PACKS, prompts: defs.flatMap((d) => d!.prompts) };
}, 60_000);

const daily: DealOptions = { seed: 's', kind: 'daily', maxDepth: 3 };
const shown = (ago: number) => ({ at: NOW - ago * DAY, kind: 'shown' as const });
const passed = (ago: number) => ({ at: NOW - ago * DAY, kind: 'passed' as const });

describe('eligibility', () => {
  const check = (p: Prompt, opts: Partial<DealOptions> = {}, over: Partial<DealInput> = {}, cap: Depth = 3) =>
    isEligible(p, { ...daily, ...opts }, input(over), cap, ['daily-splash']);
  it('applies all seven rules', () => {
    expect(check(prompt('a'))).toBe(true);
    expect(check(prompt('a', { pack: 'deck-low-tide' }))).toBe(false);
    expect(check(prompt('a', { depth: 3 }), {}, {}, 2)).toBe(false);
    expect(check(prompt('a', { form: 'photo' }))).toBe(false);
    expect(check(prompt('a', { form: 'slider' }), { forms: ['text'] })).toBe(false);
    expect(check(prompt('a', { topics: ['money'] }))).toBe(false);
    expect(check(prompt('a', { topics: ['home'] }), {}, { myMutes: ['home'] })).toBe(false);
    expect(check(prompt('a'), {}, { retired: ['a'] })).toBe(false);
    expect(check(prompt('a'), { exclude: ['a'] })).toBe(false);
    expect(check(prompt('a', { apartOk: false }), { setting: 'apart' })).toBe(false);
    expect(check(prompt('a', { apartOk: false }), { apart: true })).toBe(false);
    expect(check(prompt('a', { sameRoomOk: false }), { setting: 'same-room' })).toBe(false);
    const mem = prompt('a', { text: '{memory}: and then?' });
    expect(check(mem)).toBe(false);
    expect(check(mem, { vars: { memory: ' ' } })).toBe(false);
    expect(check(mem, { vars: { memory: 'The ferry' } })).toBe(true);
  });
  it('knows fresh, passed and stale', () => {
    const f = (e?: { at: number; kind: 'shown' | 'passed' }) => freshness('a', e ? { a: e } : {}, NOW);
    expect([f(), f(shown(399)), f(shown(400)), f(passed(44)), f(passed(45))]).toEqual(['fresh', 'stale', 'fresh', 'passed', 'fresh']);
  });
});

describe('pickOne', () => {
  const list = [prompt('a1'), prompt('a2', { form: 'slider' }), prompt('b1', { depth: 2 }), prompt('c1', { depth: 3 })];
  const spec = { seed: 's', now: NOW, seen: {}, cap: 3 };
  it('searches the target depth, then down, then up', () => {
    expect(pickOne(list, { ...spec, target: 2 })!.prompt.id).toBe('b1');
    expect(pickOne(list.slice(3), { ...spec, target: 2 })!.prompt.id).toBe('c1');
    expect(pickOne(list.slice(3), { ...spec, target: 2, downOnly: true })).toBeNull();
  });
  it('exhausts fresh cards at every depth before passed, and passed before recycled', () => {
    const seen = { b1: passed(1), a1: shown(10), a2: shown(20) };
    expect(pickOne(list, { ...spec, target: 2, seen })!.prompt.id).toBe('c1');
    expect(pickOne(list.slice(0, 3), { ...spec, target: 1, seen })).toEqual({ prompt: list[2], recycled: false });
    const r = pickOne(list.slice(0, 2), { ...spec, target: 1, seen })!;
    expect(r.recycled).toBe(true);
  });
  it('recycles only the oldest fifth, five at least', () => {
    const many = Array.from({ length: 40 }, (_, i) => prompt(`p${String(i).padStart(2, '0')}`));
    const seen = Object.fromEntries(many.map((p, i) => [p.id, shown(i + 1)]));
    for (let i = 0; i < 100; i++) expect(Number(pickOne(many, { ...spec, seed: `${i}`, seen })!.prompt.id.slice(1))).toBeGreaterThanOrEqual(32);
  });
  it('avoids a form softly', () => {
    for (let i = 0; i < 20; i++) expect(pickOne(list, { ...spec, seed: `${i}`, target: 1, avoidForm: 'text' })!.prompt.id).toBe('a2');
    expect(pickOne([list[0]!], { ...spec, avoidForm: 'text' })!.prompt.id).toBe('a1');
  });
  it('is deterministic over 1,000 runs, and seeds matter', () => {
    const first = dealDaily(pool, daily, input());
    for (let i = 0; i < 1000; i++) expect(dealDaily(pool, daily, input())).toEqual(first);
    const ids = new Set(Array.from({ length: 50 }, (_, i) => dealDaily(pool, { ...daily, seed: `${i}` }, input()).cards[0]!.prompt.id));
    expect(ids.size).toBeGreaterThan(1);
  });
});

describe('daily lanes', () => {
  const custom = (id: string, over: Partial<CustomPrompt> = {}): CustomPrompt => ({
    id, text: 'What did the heron say?', by: 'sam', for: 'both', depth: 1, topics: [], createdAt: 1, ...over,
  });
  const dayWith = (want: 'swimDay' | 'echoDay' | 'custom'): LocalDay => {
    for (let i = 0; i < 7; i++) {
      const d = addDays('2026-12-21', i);
      const plan = weekPlan('raft', isoWeekKey(d));
      if (want === 'custom' ? plan.customDays.includes(weekday(d)) : plan[want] === weekday(d)) return d;
    }
    throw new Error('no such day');
  };

  it('plans distinct special days', () => {
    for (let i = 0; i < 100; i++) {
      const p = weekPlan('raft', `2026-W${i}`, true);
      expect(new Set([p.swimDay, p.echoDay, ...p.customDays]).size).toBe(6);
      expect(weekPlan('raft', `2026-W${i}`).customDays).toEqual(p.customDays.slice(0, 2));
    }
  });
  it('deals the oldest waiting custom prompt on a custom day only', () => {
    const over = { custom: [custom('02'), custom('01')] };
    const opts = { ...daily, mix: { custom: true } };
    const hit = dealDaily(pool, opts, input(over), dayWith('custom')).cards[0]!;
    expect(hit).toMatchObject({ source: 'custom', askedBy: 'sam', askedFor: 'both', prompt: { id: 'cu.01' } });
    expect(dealDaily(pool, opts, input(over), dayWith('swimDay')).cards[0]!.source).toBe('pack');
    expect(dealDaily(pool, daily, input(over), dayWith('custom')).cards[0]!.source).toBe('pack');
  });
  it('holds custom prompts to consent and to being unused', () => {
    const ok = (c: Partial<CustomPrompt>, over: Partial<DealInput> = {}, cap: Depth = 3) =>
      eligibleCustom(input({ custom: [custom('1', c)], effective: 3, ...over }), cap).length === 1;
    expect(ok({})).toBe(true);
    expect(ok({ usedAt: 5 })).toBe(false);
    expect(ok({ depth: 3 })).toBe(true);
    expect(ok({ depth: 3 }, { effective: 2 })).toBe(false);
    expect(ok({ depth: 2 }, {}, 1)).toBe(false);
    expect(ok({ topics: ['money'] })).toBe(false);
    expect(ok({ topics: ['home'] }, { myMutes: ['home'] })).toBe(false);
    expect(ok({ passedAt: NOW - 29 * DAY })).toBe(false);
    expect(ok({ passedAt: NOW - 30 * DAY })).toBe(true);
    expect(customAsPrompt(custom('9', { depth: 3 })).echoable).toBeUndefined();
  });
  it('brings an echo back on the echo day', () => {
    const opts = { ...daily, mix: { echoFrom: [{ promptId: 'ds-001', day: '2026-01-02' }] } };
    expect(dealDaily(pool, opts, input(), dayWith('echoDay')).cards[0]).toMatchObject({ source: 'echo', echoOf: { day: '2026-01-02' }, prompt: { id: 'ds-001' } });
    expect(dealDaily(pool, opts, input(), dayWith('swimDay')).cards[0]!.source).toBe('pack');
  });
  it('swims only on the Swim day, only at a Swim dial, and never recycles a Swim card', () => {
    const swim = dayWith('swimDay');
    const swimmers = input({ effective: 3 });
    expect(dealDaily(pool, daily, swimmers, swim).cards[0]!.prompt.depth).toBe(3);
    expect(dealDaily(pool, daily, input(), swim).cards[0]!.prompt.depth).toBeLessThan(3);
    const seen = { 'dm-001': shown(3), 'dm-002': shown(4), 'dm-003': passed(4) };
    expect(dealDaily(pool, daily, input({ effective: 3, seen }), swim).cards[0]!.prompt.depth).toBeLessThan(3);
    for (let i = 0; i < 60; i++) {
      const d = addDays('2026-12-21', i);
      const c = dealDaily(pool, { ...daily, seed: d }, swimmers, d).cards[0]!;
      if (!isSwimDay(swimmers, d)) expect(c.prompt.depth).toBeLessThan(3);
    }
  });
  it('draws Splash about 60% of ordinary days, and only Splash at cap 1', () => {
    let splash = 0;
    for (let i = 0; i < 1000; i++) if (dealDaily(pool, { ...daily, seed: `${i}` }, input()).cards[0]!.prompt.depth === 1) splash++;
    expect(splash).toBeGreaterThan(540);
    expect(splash).toBeLessThan(660);
    for (let i = 0; i < 50; i++) expect(dealDaily(pool, { ...daily, seed: `${i}` }, input({ effective: 1 })).cards[0]!.prompt.depth).toBe(1);
  });
  it('judges the first week by the slot\'s day, whatever day it is on this phone', () => {
    const deal = (today: LocalDay) => dealDaily(pool, daily, input({ today, firstWeekEnds: '2026-12-26' }), '2026-12-25');
    expect(deal('2026-12-26')).toEqual(deal('2026-12-25'));
    expect(deal('2026-12-26').cap).toBe(1);
  });
  it('returns nothing, calmly, when everything is retired', () => {
    expect(dealDaily(pool, daily, input({ retired: pool.prompts.map((p) => p.id) }))).toEqual({ cap: 2, recycled: false, cards: [] });
  });
});

describe('400 days with the shipped cards', () => {
  it('never repeats while fresh cards remain, and a retired card stays away', () => {
    const start = '2026-12-25';
    const seen: DealInput['seen'] = {};
    const retired: string[] = [];
    const last = new Map<string, number>();
    const size = eligiblePrompts(real, daily, input(), 2).length;
    let recycledAt = -1;
    for (let i = 0; i < 400; i++) {
      const today = addDays(start, i);
      const now = NOW + i * DAY;
      const deal = dealDaily(real, { ...daily, seed: `d${i}` }, input({ now, today, seen, retired }), today);
      const p = deal.cards[0]!.prompt;
      expect(retired).not.toContain(p.id);
      if (deal.recycled) { if (recycledAt < 0) recycledAt = i; }
      else expect(last.has(p.id)).toBe(false);
      last.set(p.id, i);
      seen[p.id] = { at: now, kind: 'shown' };
      if (i % 100 === 50) retired.push(p.id);
    }
    expect(size).toBeGreaterThan(280);
    expect(recycledAt === -1 || recycledAt >= size - 1).toBe(true);
  }, 60_000);
  it('brings a passed card back no sooner than 45 days while fresh ones remain', () => {
    const seen: DealInput['seen'] = { 'ds-001': passed(0) };
    for (let i = 0; i < 45; i++) {
      const c = dealDaily(real, { ...daily, seed: `p${i}` }, input({ now: NOW + i * DAY - 1, seen }));
      expect(c.cards[0]!.prompt.id).not.toBe('ds-001');
    }
  });
});

describe('sessions', () => {
  const minutes = [5, 10, 15, 25] as const;
  const count = { 5: 3, 10: 5, 15: 7, 25: 10 };
  const open = (cap: Depth): DealInput => input({
    effective: (cap === 4 ? 3 : cap) as 1 | 2 | 3, diveAgreed: cap === 4,
    topicsOn: ['family', 'money', 'kids', 'faith', 'health', 'intimacy', 'work', 'future', 'home'],
  });
  const session = (m: 5 | 10 | 15 | 25, seed: string) => ({ seed, packs: ['deck-low-tide', 'deck-small-hours'], maxDepth: 4 as const, minutes: m, dive: true });

  it('matches the arc table and holds its shape for 200 seeds per cell', () => {
    for (const m of minutes) for (const cap of [1, 2, 3, 4] as const) {
      const inp = open(cap);
      const real0 = dealCap(session(m, 's'), inp);
      const arc = arcFor(m, real0);
      for (let i = 0; i < 200; i++) {
        const deal = pickSession(real, session(m, `${m}.${cap}.${i}`), inp);
        const cards = deal.cards.map((c) => c.prompt);
        expect(cards).toHaveLength(count[m]);
        expect(cards.slice(0, -1).map((c) => c.depth)).toEqual(arc);
        const depths = cards.map((c) => c.depth);
        expect(depths[0]).toBe(1);
        for (let k = 1; k < depths.length; k++) expect(depths[k]! - depths[k - 1]!).toBeLessThanOrEqual(1);
        expect(Math.max(...depths.slice(0, -1))).toBe(real0);
        expect(cards.at(-1)!.closer).toBe(true);
        expect(depths.at(-1)).toBeLessThanOrEqual(2);
        expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
        for (const t of ['kids', 'faith', 'health', 'intimacy'] as const) expect(cards.filter((c) => c.topics.includes(t)).length).toBeLessThanOrEqual(2);
      }
    }
  }, 120_000);
  it('ends on a closer while the deck has one, for every deck by itself with the switches as they come', () => {
    for (const pack of PACKS.filter((p) => p.kind === 'deck')) for (const setting of ['any', 'same-room'] as const) {
      for (const m of minutes) for (const effective of [1, 2, 3] as const) {
        const inp = input({ effective, topicsOn: ['work', 'future', 'home', ...(pack.needs ? [pack.needs] : [])] });
        for (let i = 0; i < 200; i++) {
          const opts = { seed: `q${i}`, packs: [pack.id], maxDepth: 4 as const, minutes: m, setting };
          const cap = dealCap(opts, inp);
          const closers = eligiblePrompts(real, opts, inp, cap).filter((p) => p.closer);
          const cards = pickSession(real, opts, inp).cards;
          if (closers.length === 0 || cards.length === 0) continue;
          const where = `${pack.id} ${setting} ${m} min dial ${effective} seed ${i}`;
          expect(cards.at(-1)!.prompt.closer, where).toBe(true);
          expect(cards.at(-1)!.role, where).toBe('surfacing');
          expect(new Set(cards.map((c) => c.prompt.id)).size, where).toBe(cards.length);
        }
      }
    }
  }, 120_000);
  it('keeps the last closer usable: a card that would use up its topic is not dealt before it', () => {
    const p = (id: string, over: Partial<Prompt> = {}) => prompt(id, { pack: 'deck-low-tide', ...over });
    const small: Pool = { packs: pool.packs, prompts: [
      p('a', { topics: ['health'] }), p('b', { topics: ['health'] }), p('c', { topics: ['health'] }), p('d'), p('e'), p('z', { topics: ['health'], closer: true }),
    ] };
    for (let i = 0; i < 60; i++) {
      const cards = pickSession(small, { seed: `${i}`, packs: ['deck-low-tide'], maxDepth: 1, minutes: 10 }, input({ topicsOn: ['health'] })).cards;
      expect(cards.at(-1)!.prompt.id).toBe('z');
      expect(cards.filter((c) => c.prompt.topics.includes('health')).length).toBeLessThanOrEqual(2);
    }
  });
  it('brings one written question in about a third of the sessions, in the middle, and keeps the shape', () => {
    const custom = [
      { id: 'c1', text: 'What did you nearly tell me today?', by: 'ann', for: 'ben', depth: 2 as const, topics: [], createdAt: 1 },
      { id: 'c2', text: 'What should we cook on a rainy day?', by: 'ben', for: 'both', depth: 1 as const, topics: ['health' as const], createdAt: 2 },
    ];
    for (const waiting of [custom, custom.slice(1)]) for (const m of minutes) {
      const inp = { ...open(3), custom: waiting };
      let brought = 0;
      for (let i = 0; i < 300; i++) {
        const opts = { ...session(m, `cu${i}`), mix: { custom: true } };
        const cards = pickSession(real, opts, inp).cards;
        expect(pickSession(real, opts, inp).cards).toEqual(cards);
        const at = cards.findIndex((c) => c.source === 'custom');
        expect(cards).toHaveLength(count[m]);
        expect(cards.at(-1)!.prompt.closer).toBe(true);
        for (let k = 1; k < cards.length; k++) expect(cards[k]!.prompt.depth - cards[k - 1]!.prompt.depth).toBeLessThanOrEqual(1);
        expect(cards.filter((c) => c.prompt.topics.includes('health')).length).toBeLessThanOrEqual(2);
        if (at < 0) continue;
        brought += 1;
        expect(cards.filter((c) => c.source === 'custom')).toHaveLength(1);
        expect(cards[at]).toMatchObject({ role: 'deeper', askedBy: waiting[0]!.by, askedFor: waiting[0]!.for, prompt: { id: `cu.${waiting[0]!.id}` } });
        expect(at).toBeGreaterThan(0);
        expect(at).toBeLessThan(cards.length - 1);
      }
      expect(brought).toBeGreaterThan(60);
      expect(brought).toBeLessThan(140);
      expect(pickSession(real, session(m, 'plain'), inp).cards.every((c) => c.source === 'pack')).toBe(true);
    }
  }, 120_000);
  it('leaves a written question out when a topic is off, it is too deep, or the feature takes no text', () => {
    const c = { id: 'c1', text: 'What are we saving for?', by: 'ann', for: 'both', depth: 3 as const, topics: ['money' as const], createdAt: 1 };
    const brings = (inp: DealInput, more = {}) => Array.from({ length: 40 }, (_, i) =>
      pickSession(real, { ...session(15, `n${i}`), mix: { custom: true }, ...more }, inp).cards.some((x) => x.source === 'custom')).some(Boolean);
    expect(brings({ ...open(3), custom: [c] })).toBe(true);
    expect(brings({ ...open(3), custom: [c], topicsOn: ['home'] })).toBe(false);
    expect(brings({ ...open(3), custom: [c], myMutes: ['money'] })).toBe(false);
    expect(brings({ ...open(2), custom: [c] })).toBe(false);
    expect(brings({ ...open(3), custom: [c] }, { forms: ['pick-one', 'slider', 'this-or-that'] })).toBe(false);
  });
  it('names the roles', () => {
    const roles = pickSession(real, session(15, 'r'), open(3)).cards.map((c) => c.role);
    expect(roles).toEqual(['warm-up', 'warm-up', 'deeper', 'deeper', 'deeper', 'deeper', 'surfacing']);
  });
  it('never jumps two tiers, even when a deck has no Splash cards', () => {
    const deal = pickSession(real, { seed: 'z', packs: ['deck-loose-change'], maxDepth: 4, minutes: 25, dive: true }, open(4));
    const depths = deal.cards.map((c) => c.prompt.depth);
    for (let k = 1; k < depths.length; k++) expect(depths[k]! - depths[k - 1]!).toBeLessThanOrEqual(1);
    expect(deal.cards).toHaveLength(10);
    expect(deal.cards.map((c) => c.role).slice(0, 3)).toEqual(['warm-up', 'warm-up', 'deeper']);
    expect(pickSession(real, { seed: 'z', packs: ['deck-map-room'], maxDepth: 4, minutes: 15 }, open(2)).cards).toHaveLength(7);
  });
  it('is empty with fewer than two cards', () => {
    expect(pickSession(pool, { seed: 'e', packs: ['deck-loose-change'], maxDepth: 3, minutes: 10 }, input()).cards).toEqual([]);
  });
});

describe('swaps', () => {
  const card = (p: Prompt, over: Partial<DealtCardData> = {}): DealtCardData => ({ prompt: p, source: 'pack', ...over });
  const req = (replaced: DealtCardData, over = {}) => ({
    replaced, index: 0, generation: 1, dealSeed: 's', cap: 3 as Depth, everInSlot: [replaced.prompt.id], day: '2026-12-25', ...over,
  });
  it('never goes deeper, never repeats inside the slot, prefers another form', () => {
    const from = real.prompts.find((p) => p.id === 'dw-001')!;
    const ever = [from.id];
    for (let i = 0; i < 12; i++) {
      const hit = pickSwap(real, daily, input({ effective: 3 }), req(card(from), { generation: i + 1, everInSlot: ever }))!;
      expect(hit.card.prompt.depth).toBeLessThanOrEqual(2);
      expect(ever).not.toContain(hit.card.prompt.id);
      expect(hit.card.prompt.form).not.toBe(from.form);
      ever.push(hit.card.prompt.id);
    }
  });
  it('keeps a closer at the end while one is left', () => {
    const last = card(pool.prompts.find((p) => p.id === 'lt-002')!, { role: 'surfacing' });
    const opts: DealOptions = { seed: 's', packs: ['deck-low-tide', 'daily-splash'], maxDepth: 3 };
    const ever = ['lt-002'];
    for (let g = 1; g <= 5; g++) {
      const hit = pickSwap(pool, opts, input(), req(last, { generation: g, everInSlot: ever }))!;
      expect(hit.card.role).toBe('surfacing');
      expect(hit.card.prompt.closer).toBe(true);
      ever.push(hit.card.prompt.id);
    }
    expect(pickSwap(pool, opts, input(), req(last, { generation: 6, everInSlot: ever }))!.card.prompt.depth).toBe(1);
  });
  it('replaces custom and echo cards from the packs', () => {
    const c = card(customAsPrompt({ id: 'q', text: 'What did the heron say?', by: 'sam', for: 'both', depth: 1, topics: [], createdAt: 1 }), { source: 'custom', askedBy: 'sam' });
    const hit = pickSwap(pool, daily, input(), req(c))!;
    expect(hit.card.source).toBe('pack');
    expect(hit.card.askedBy).toBeUndefined();
  });
  it('surfaces with light cards', () => {
    const deep = card(pool.prompts.find((p) => p.id === 'lc-009')!);
    const opts: DealOptions = { seed: 's', packs: ['deck-loose-change'], maxDepth: 4 };
    const hit = pickSwap(pool, opts, input({ topicsOn: ['money'] }), req(deep, { cap: 4, maxDepth: 2, preferCloser: true }))!;
    expect(hit.card.prompt.depth).toBe(2);
    expect(hit.card.prompt.closer).toBe(true);
  });
  it('falls back to the general deck when a needs deck is muted here', () => {
    const c = card(pool.prompts.find((p) => p.id === 'lc-001')!);
    const opts: DealOptions = { seed: 's', packs: ['deck-loose-change'], maxDepth: 3 };
    expect(pickSwap(pool, opts, input({ topicsOn: ['money'], myMutes: ['money'] }), req(c))!.card.prompt.pack).toBe('deck-low-tide');
  });
  it('returns null when nothing fits', () => {
    expect(pickSwap(pool, daily, input({ retired: pool.prompts.map((p) => p.id) }), req(card(pool.prompts[0]!)))).toBeNull();
  });
});

describe('dealBase', () => {
  it('routes sessions, daily deals and single deals', () => {
    expect(dealBase(real, { seed: 'a', packs: ['deck-mischief'], maxDepth: 2, minutes: 5 }, input()).cards).toHaveLength(3);
    expect(dealBase(real, daily, input()).cards).toHaveLength(1);
    const one = dealBase(real, { seed: 'a', kind: 'memory', maxDepth: 2, vars: { memory: 'The ferry' }, packs: ['memory-my-side'] }, input());
    expect(one.cards[0]).toMatchObject({ source: 'pack', vars: { memory: 'The ferry' } });
  });
});
