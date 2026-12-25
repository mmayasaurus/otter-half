import { describe, expect, it } from 'vitest';
import { SealError } from './errors';
import {
  GUARD_MS, derivePair, lapsesAt, nextBoundaryDelay, planEdit, planMarkSeen, planRelease, planRemove, planSaveDraft,
  planSeal, planUnsend, runCompareAndSet, termsFrom, type DocLike, type PairCtx, type PairSnapshot,
} from './pair-logic';
import { FakeServer, Phone } from './testing/fake';
import type { PairPartDoc, PairSlipDoc, PairTerms } from './types';

type Body = { text: string };
const HOUR = 3_600_000;
const BOTH: PairTerms = { rule: { type: 'both-in' }, lapseHours: 72 };
const T0 = 1_000_000;

function part(by: string, over: Partial<PairPartDoc<Body>> = {}, meta: Partial<Omit<DocLike<unknown>, 'data'>> = {}): DocLike<PairPartDoc<Body>> {
  return {
    data: { v: 1, kind: 'part', sealed: true, pairId: 'p1', by, body: { text: `${by} says hi` }, sealedAt: T0, terms: BOTH, ...over },
    rev: 1, pending: false, ...meta,
  };
}
function slip(over: Partial<PairSlipDoc<Body>> = {}): DocLike<PairSlipDoc<Body>> {
  return { data: { v: 1, kind: 'slip', pairId: 'p1', ...over }, rev: 1, pending: false };
}
const ctx = (over: Partial<PairCtx> = {}): PairCtx => ({ me: 'a', now: T0 + 1000, synced: true, ...over });
const code = (fn: () => unknown): string | undefined => {
  try { fn(); } catch (e) { return e instanceof SealError ? e.code : `other:${String(e)}`; }
  return undefined;
};
const rejects = async (p: Promise<unknown>): Promise<string | undefined> => {
  try { await p; } catch (e) { return e instanceof SealError ? e.code : `other:${String(e)}`; }
  return undefined;
};

describe('derivePair: readability of the partner part (R1–R5)', () => {
  it('nothing at all is empty', () => {
    const s = derivePair<Body>({}, ctx());
    expect(s).toEqual({ ready: true, status: 'empty' });
    expect(derivePair<Body>({}, ctx({ ready: false })).ready).toBe(false);
  });

  it('R1: a released part is readable without sync and without my part', () => {
    const s = derivePair({ theirs: part('b', { releasedAt: T0 + 5 }) }, ctx({ synced: false }));
    expect(s.status).toBe('theirs-only');
    expect(s.theirs).toMatchObject({ exists: true, via: 'released', releasedEarly: true, body: { text: 'b says hi' }, sealedAt: T0 });
    expect(s.revealedAt).toBe(T0 + 5);
    expect(s.waiting).toBeUndefined();
  });

  it('R3: both-in opens once my part exists and is confirmed and we are synced', () => {
    const snap: PairSnapshot<Body> = { mine: part('a', { sealedAt: T0 + 50 }), theirs: part('b') };
    const s = derivePair(snap, ctx());
    expect(s.status).toBe('both');
    expect(s.theirs?.via).toBe('pair');
    expect(s.theirs?.body).toEqual({ text: 'b says hi' });
    expect(s.revealedAt).toBe(T0 + 50); // the later sealedAt
    expect(s.waiting).toBeUndefined();
  });

  it('R3 needs confirmation: a pending part of mine gives waiting sync and no body', () => {
    for (const meta of [{ pending: true, rev: 0 }, { pending: true, rev: 3 }, { pending: false, rev: 0 }]) {
      const s = derivePair({ mine: part('a', {}, meta), theirs: part('b') }, ctx());
      expect(s.status).toBe('both');
      expect(s.theirs?.body).toBeUndefined();
      expect(s.theirs?.via).toBeUndefined();
      expect(s.theirs?.sealedAt).toBeUndefined();
      expect(s.waiting).toBe('sync');
    }
  });

  it('R3 needs sync: confirmed but not synced waits on sync', () => {
    const s = derivePair({ mine: part('a'), theirs: part('b') }, ctx({ synced: false }));
    expect(s.theirs?.body).toBeUndefined();
    expect(s.waiting).toBe('sync');
  });

  it('R3 holds when my part is removed (a removed part still counts as present)', () => {
    const s = derivePair({ mine: part('a', { removedAt: T0 + 9, body: undefined }), theirs: part('b') }, ctx());
    expect(s.theirs?.via).toBe('pair');
    expect(s.mine).toMatchObject({ removed: true, locked: true });
    expect(s.mine?.body).toBeUndefined();
  });

  it('theirs sealed and mine absent: my move, nobody is waited on, teaser visible, body hidden', () => {
    const s = derivePair({ theirs: part('b', { teaser: 'soup' }) }, ctx());
    expect(s.status).toBe('theirs-only');
    expect(s.theirs).toEqual({ exists: true, teaser: 'soup' });
    expect(s.waiting).toBeUndefined();
    expect(s.revealedAt).toBeUndefined();
  });

  it('R4: a lone part lapses over as a letter at lapsesAt, for a synced reader only', () => {
    const snap: PairSnapshot<Body> = { theirs: part('b', { terms: { rule: { type: 'both-in' }, lapseHours: 1 } }) };
    const at = T0 + HOUR;
    expect(derivePair(snap, ctx({ now: at - 1 })).theirs?.body).toBeUndefined();
    const open = derivePair(snap, ctx({ now: at }));
    expect(open.status).toBe('theirs-only');
    expect(open.theirs).toMatchObject({ via: 'lapsed', body: { text: 'b says hi' } });
    expect(open.theirs?.releasedEarly).toBeUndefined();
    expect(open.revealedAt).toBe(at);
    const offline = derivePair(snap, ctx({ now: at + 5, synced: false }));
    expect(offline.theirs?.body).toBeUndefined();
    expect(offline.waiting).toBe('sync');
  });

  it('R4 never applies with lapseHours null', () => {
    const snap: PairSnapshot<Body> = { theirs: part('b', { terms: { rule: { type: 'both-in' }, lapseHours: null } }) };
    const s = derivePair(snap, ctx({ now: T0 + 10_000 * HOUR }));
    expect(s.theirs?.body).toBeUndefined();
    expect(s.waiting).toBeUndefined();
  });

  it('R5: an at-rule part opens at its time, synced; before that it waits on the rule', () => {
    const when = T0 + 5000;
    const snap: PairSnapshot<Body> = { theirs: part('b', { terms: { rule: { type: 'at', when }, lapseHours: 72 } }) };
    const before = derivePair(snap, ctx({ now: when - 1 }));
    expect(before.waiting).toBe('rule');
    expect(before.theirs?.body).toBeUndefined();
    expect(before.opensAt).toBe(when);
    const after = derivePair(snap, ctx({ now: when }));
    expect(after.theirs).toMatchObject({ via: 'rule', body: { text: 'b says hi' } });
    expect(after.revealedAt).toBe(when);
    expect(derivePair(snap, ctx({ now: when, synced: false })).waiting).toBe('sync');
    // sealed after the opening time: revealedAt is the sealing time
    const late: PairSnapshot<Body> = { theirs: part('b', { sealedAt: when + 77, terms: { rule: { type: 'at', when }, lapseHours: null } }) };
    expect(derivePair(late, ctx({ now: when + 100 })).revealedAt).toBe(when + 77);
  });

  it('the lapse is ignored for at-rule parts even when lapseHours is set', () => {
    const p = part('b', { terms: { rule: { type: 'at', when: T0 + 1000 * HOUR }, lapseHours: 1 } });
    expect(lapsesAt(p.data)).toBeUndefined();
    expect(derivePair({ theirs: p }, ctx({ now: T0 + 2 * HOUR })).theirs?.body).toBeUndefined();
  });

  it('R2: once seen, it stays readable offline and unsynced, with via recomputed', () => {
    const seen = slip({ seenAt: T0 + 300 });
    const both = derivePair({ mine: part('a', {}, { pending: true, rev: 4 }), theirs: part('b'), slip: seen }, ctx({ synced: false }));
    expect(both.status).toBe('revealed');
    expect(both.theirs).toMatchObject({ via: 'pair', body: { text: 'b says hi' } });
    expect(both.seenAt).toBe(T0 + 300);
    const lone = derivePair({ theirs: part('b', { terms: { rule: { type: 'both-in' }, lapseHours: 1 } }), slip: seen },
      ctx({ synced: false, now: T0 + 2 * HOUR }));
    expect(lone.theirs?.via).toBe('lapsed');
    // seen but no rule row holds any more (for example my own part was removed from the cache): falls back to 'pair'
    const odd = derivePair({ theirs: part('b'), slip: seen }, ctx({ synced: false }));
    expect(odd.theirs?.via).toBe('pair');
    expect(odd.status).toBe('theirs-only');
  });

  it('a lone letter I already read, then my own seal, is revealed straight away', () => {
    const letter = part('b', { releasedAt: T0 + 10 });
    const s = derivePair({ mine: part('a', { sealedAt: T0 + 500 }), theirs: letter, slip: slip({ seenAt: T0 + 20 }) }, ctx());
    expect(s.status).toBe('revealed');
    expect(s.theirs?.via).toBe('released');
  });

  it('a removed partner part shows the placeholder, keeps mine, and closes the pair', () => {
    const s = derivePair({ mine: part('a'), theirs: part('b', { removedAt: T0 + 400, body: undefined, teaser: undefined }) }, ctx());
    expect(s.theirs).toEqual({ exists: true, removed: true });
    expect(s.status).toBe('revealed');
    expect(s.mine?.body).toEqual({ text: 'a says hi' });
    expect(s.waiting).toBeUndefined();
    expect(derivePair({ theirs: part('b', { removedAt: 5 }) }, ctx()).status).toBe('theirs-only');
  });

  it("a part's own terms govern it, not the hook options", () => {
    const theirs = part('b', { terms: { rule: { type: 'both-in' }, lapseHours: null } });
    const s = derivePair({ theirs }, ctx({ now: T0 + 500 * HOUR, defaults: { lapseHours: 1 } }));
    expect(s.theirs?.body).toBeUndefined();
    const mine = part('a', { terms: { rule: { type: 'both-in' }, lapseHours: 2 } });
    expect(derivePair({ mine }, ctx({ defaults: { lapseHours: null } })).mine?.lapsesAt).toBe(T0 + 2 * HOUR);
  });
});

describe('derivePair: my side (openToPartner, locked, waiting, status)', () => {
  it('mine only, both-in: waiting on the partner, unlocked, with a lapse time', () => {
    const s = derivePair({ mine: part('a', { teaser: 'blue' }) }, ctx());
    expect(s.status).toBe('mine-only');
    expect(s.waiting).toBe('partner');
    expect(s.mine).toEqual({
      body: { text: 'a says hi' }, sealedAt: T0, teaser: 'blue', pending: false, openToPartner: false, locked: false,
      lapsesAt: T0 + 72 * HOUR,
    });
  });

  it('released → locked', () => {
    const s = derivePair({ mine: part('a', { releasedAt: T0 + 1 }) }, ctx());
    expect(s.mine).toMatchObject({ openToPartner: 'released', locked: true });
    expect(s.mine?.lapsesAt).toBeUndefined();
    expect(s.waiting).toBe('partner');
  });

  it('pair: partner part present (removed or not) and mine confirmed → locked; unconfirmed → not yet', () => {
    expect(derivePair({ mine: part('a'), theirs: part('b') }, ctx()).mine).toMatchObject({ openToPartner: 'pair', locked: true });
    expect(derivePair({ mine: part('a'), theirs: part('b', { removedAt: 3 }) }, ctx()).mine?.openToPartner).toBe('pair');
    const pending = derivePair({ mine: part('a', {}, { pending: true, rev: 0 }), theirs: part('b') }, ctx());
    expect(pending.mine).toMatchObject({ openToPartner: false, locked: false, pending: true });
  });

  it('lapse guard band: locked from lapsesAt − 60 s', () => {
    const mine = part('a', { terms: { rule: { type: 'both-in' }, lapseHours: 1 } });
    const at = T0 + HOUR;
    expect(derivePair({ mine }, ctx({ now: at - GUARD_MS - 1 })).mine).toMatchObject({ openToPartner: false, locked: false });
    expect(derivePair({ mine }, ctx({ now: at - GUARD_MS })).mine).toMatchObject({ openToPartner: 'lapsed', locked: true });
    expect(derivePair({ mine }, ctx({ now: at + 1 })).mine?.openToPartner).toBe('lapsed');
  });

  it('the lapse is not applied once the second part exists', () => {
    const terms: PairTerms = { rule: { type: 'both-in' }, lapseHours: 1 };
    const s = derivePair({ mine: part('a', { terms }, { pending: true, rev: 0 }), theirs: part('b', { terms }) },
      ctx({ now: T0 + 5 * HOUR }));
    expect(s.mine?.openToPartner).toBe(false); // would be 'pair' once confirmed, never 'lapsed'
    expect(s.theirs?.via).toBeUndefined(); // and theirs is not a letter: it waits for my confirmation
    expect(s.waiting).toBe('sync');
    expect(s.mine?.lapsesAt).toBeUndefined();
  });

  it('at rule: locked from when − 60 s; waiting rule until then', () => {
    const when = T0 + 10 * HOUR;
    const mine = part('a', { terms: { rule: { type: 'at', when }, lapseHours: null } });
    const early = derivePair({ mine }, ctx({ now: when - GUARD_MS - 1 }));
    expect(early.mine).toMatchObject({ openToPartner: false, locked: false });
    expect(early.waiting).toBe('rule');
    expect(early.opensAt).toBe(when);
    expect(derivePair({ mine }, ctx({ now: when - GUARD_MS })).mine).toMatchObject({ openToPartner: 'rule', locked: true });
    expect(derivePair({ mine }, ctx({ now: when + 1 })).waiting).toBeUndefined();
  });

  it('both parts under an at rule wait for the rule and report opensAt', () => {
    const when = T0 + HOUR;
    const terms: PairTerms = { rule: { type: 'at', when }, lapseHours: null };
    const snap: PairSnapshot<Body> = { mine: part('a', { terms }), theirs: part('b', { terms }) };
    const s = derivePair(snap, ctx());
    expect(s).toMatchObject({ status: 'both', waiting: 'rule', opensAt: when });
    expect(derivePair(snap, ctx({ now: when })).theirs?.via).toBe('rule');
  });

  it('opensAt comes from the hook options in the empty state', () => {
    expect(derivePair<Body>({}, ctx({ defaults: { rule: { type: 'at', when: 42 } } })).opensAt).toBe(42);
  });

  it('status: both readable and unseen is "both"; with seenAt it is "revealed"', () => {
    const snap: PairSnapshot<Body> = { mine: part('a'), theirs: part('b') };
    expect(derivePair(snap, ctx()).status).toBe('both');
    expect(derivePair({ ...snap, slip: slip({ seenAt: 9 }) }, ctx()).status).toBe('revealed');
  });

  it('exposes my private draft', () => {
    expect(derivePair({ slip: slip({ draft: [{ text: 'half a thought' }], draftAt: 4 }) }, ctx()).draft).toEqual({ text: 'half a thought' });
  });

  it('nextBoundaryDelay points at the next guard or opening time, clamped', () => {
    const mine = part('a', { terms: { rule: { type: 'both-in' }, lapseHours: 1 } });
    expect(nextBoundaryDelay({ mine }, T0)).toBe(HOUR - GUARD_MS);
    expect(nextBoundaryDelay({ mine }, T0 + HOUR - GUARD_MS)).toBe(GUARD_MS);
    expect(nextBoundaryDelay({ mine }, T0 + HOUR - 10)).toBe(1000); // never under a second
    expect(nextBoundaryDelay({ mine }, T0 + HOUR)).toBeUndefined();
    expect(nextBoundaryDelay({ mine: part('a') }, T0)).toBe(12 * HOUR); // never over twelve hours
    expect(nextBoundaryDelay({ mine: part('a', { terms: { rule: { type: 'both-in' }, lapseHours: null } }) }, T0)).toBeUndefined();
  });

  it('termsFrom applies the defaults and rejects nonsense', () => {
    expect(termsFrom(undefined)).toEqual({ rule: { type: 'both-in' }, lapseHours: 72 });
    expect(termsFrom({ lapseHours: null })).toEqual({ rule: { type: 'both-in' }, lapseHours: null });
    expect(termsFrom({ rule: { type: 'at', when: 9 }, lapseHours: 5 })).toEqual({ rule: { type: 'at', when: 9 }, lapseHours: null });
    expect(code(() => termsFrom({ lapseHours: -1 }))).toBe('bad-rule');
    expect(code(() => termsFrom({ rule: { type: 'at', when: Number.NaN } }))).toBe('bad-rule');
  });
});

describe('plans', () => {
  const C = 'x.answers';
  it('seal writes the part, touches the gate and clears the draft privately', () => {
    const plan = planSeal<Body>(C, 'p1', {}, ctx({ defaults: { lapseHours: 5 } }), { text: 'hello' }, { teaser: '  two words here ' });
    expect(plan.kind).toBe('plain');
    expect(plan.ops).toEqual([
      { op: 'set', coll: C, id: 'p1.p.a', data: { v: 1, kind: 'part', sealed: true, pairId: 'p1', by: 'a', body: { text: 'hello' },
        teaser: 'two', sealedAt: T0 + 1000, terms: { rule: { type: 'both-in' }, lapseHours: 5 } } },
      { op: 'merge', coll: C, id: 'p1.g', patch: { v: 1, kind: 'gate', pairId: 'p1', touch: { a: T0 + 1000 } } },
      { op: 'merge', coll: C, id: 'p1.s.a', patch: { v: 1, kind: 'slip', pairId: 'p1', draft: null, draftAt: null }, opts: { private: true } },
    ]);
  });
  it('seal refuses bodies over 48 KB', () => {
    expect(code(() => planSeal(C, 'p1', {}, ctx(), { text: 'x'.repeat(49 * 1024) }))).toBe('too-big');
    expect(code(() => planSeal(C, 'p1', {}, ctx(), { text: 'é'.repeat(25 * 1024) }))).toBe('too-big'); // bytes, not characters
    expect(code(() => planSeal(C, 'p1', {}, ctx(), { text: 'x'.repeat(40 * 1024) }))).toBeUndefined();
  });
  it('seal over an unlocked part is a compare-and-set edit that keeps sealedAt and terms', () => {
    const mine = part('a', { teaser: 'old' }, { rev: 4 });
    const plan = planSeal(C, 'p1', { mine, gate: { data: { v: 1, kind: 'gate', pairId: 'p1', touch: {} }, rev: 7, pending: false } },
      ctx({ defaults: { lapseHours: 1 } }), { text: 'new' });
    expect(plan.kind).toBe('cas');
    expect(plan.ops[0]).toMatchObject({ op: 'set', id: 'p1.p.a', opts: { ifRev: 4 },
      data: { body: { text: 'new' }, sealedAt: T0, editedAt: T0 + 1000, terms: BOTH, teaser: 'old' } });
    expect(plan.ops[1]).toMatchObject({ op: 'merge', id: 'p1.g', opts: { ifRev: 7 } });
  });
  it('edit can clear the teaser and uses ifRev 0 for a missing gate', () => {
    const plan = planEdit(C, 'p1', { mine: part('a', { teaser: 'old' }) }, ctx(), { text: 'n' }, { teaser: '' });
    expect((plan.ops[0] as { data: Record<string, unknown> }).data.teaser).toBeUndefined();
    expect(plan.ops[1]).toMatchObject({ opts: { ifRev: 0 } });
  });
  it('edit and unsend refuse without a part, and once locked', () => {
    expect(code(() => planEdit(C, 'p1', {}, ctx(), { text: 'n' }))).toBe('nothing-sealed');
    expect(code(() => planUnsend(C, 'p1', {}, ctx()))).toBe('nothing-sealed');
    const locked: PairSnapshot<Body> = { mine: part('a'), theirs: part('b') };
    expect(code(() => planEdit(C, 'p1', locked, ctx(), { text: 'n' }))).toBe('already-open');
    expect(code(() => planUnsend(C, 'p1', locked, ctx()))).toBe('already-open');
    expect(code(() => planSeal(C, 'p1', locked, ctx(), { text: 'n' }))).toBe('already-open');
    expect(code(() => planUnsend(C, 'p1', { mine: part('a', { releasedAt: 5 }) }, ctx()))).toBe('already-open');
  });
  it('unsend deletes the part with ifRev and puts the body back in the draft', () => {
    const plan = planUnsend(C, 'p1', { mine: part('a', {}, { rev: 2 }) }, ctx());
    expect(plan.kind).toBe('cas');
    expect(plan.ops).toEqual([
      { op: 'del', coll: C, id: 'p1.p.a', opts: { ifRev: 2 } },
      { op: 'merge', coll: C, id: 'p1.g', patch: { v: 1, kind: 'gate', pairId: 'p1', touch: { a: T0 + 1000 } }, opts: { ifRev: 0 } },
      { op: 'merge', coll: C, id: 'p1.s.a', patch: { v: 1, kind: 'slip', pairId: 'p1', draft: [{ text: 'a says hi' }], draftAt: T0 + 1000 },
        opts: { private: true } },
    ]);
  });
  it('release is plain, idempotent, and refused for a removed part', () => {
    expect(planRelease(C, 'p1', { mine: part('a') }, ctx()).ops[0]).toEqual({ op: 'merge', coll: C, id: 'p1.p.a', patch: { releasedAt: T0 + 1000 } });
    expect(planRelease(C, 'p1', { mine: part('a', { releasedAt: 3 }) }, ctx()).kind).toBe('noop');
    expect(code(() => planRelease(C, 'p1', {}, ctx()))).toBe('nothing-sealed');
    expect(code(() => planRelease(C, 'p1', { mine: part('a', { removedAt: 3 }) }, ctx()))).toBe('removed');
  });
  it('remove blanks a locked part; an unlocked one is unsent instead; after it, seal is closed', () => {
    const locked: PairSnapshot<Body> = { mine: part('a'), theirs: part('b') };
    const plan = planRemove(C, 'p1', locked, ctx());
    expect(plan.kind).toBe('plain');
    expect(plan.ops[0]).toEqual({ op: 'merge', coll: C, id: 'p1.p.a', patch: { body: null, teaser: null, removedAt: T0 + 1000 } });
    expect(planRemove(C, 'p1', { mine: part('a') }, ctx()).kind).toBe('cas');
    expect(planRemove(C, 'p1', { mine: part('a', { removedAt: 1 }) }, ctx()).kind).toBe('noop');
    expect(code(() => planSeal(C, 'p1', { mine: part('a', { removedAt: 1 }) }, ctx(), { text: 'again' }))).toBe('removed');
    expect(code(() => planRemove(C, 'p1', {}, ctx()))).toBe('nothing-sealed');
  });
  it('markSeen writes once, privately, and only when theirs is readable', () => {
    expect(planMarkSeen(C, 'p1', { theirs: part('b') }, ctx()).kind).toBe('noop');
    const ok = planMarkSeen(C, 'p1', { mine: part('a'), theirs: part('b') }, ctx());
    expect(ok.ops).toEqual([{ op: 'merge', coll: C, id: 'p1.s.a', patch: { v: 1, kind: 'slip', pairId: 'p1', seenAt: T0 + 1000 }, opts: { private: true } }]);
    expect(planMarkSeen(C, 'p1', { mine: part('a'), theirs: part('b'), slip: slip({ seenAt: 3 }) }, ctx()).kind).toBe('noop');
  });
  it('saveDraft merges into the private slip; null clears', () => {
    expect(planSaveDraft(C, 'p1', ctx(), { text: 'd' }).ops[0]).toMatchObject({ op: 'merge', id: 'p1.s.a', opts: { private: true },
      patch: { draft: [{ text: 'd' }], draftAt: T0 + 1000 } });
    expect(planSaveDraft(C, 'p1', ctx(), null).ops[0]).toMatchObject({ patch: { draft: null } });
  });
  it('a new draft replaces the old one whole: no field of an earlier draft survives, and nulls are kept', () => {
    const p = new Phone<Body>(new FakeServer(), 'a', 'b', C, 'p1');
    p.write(planSaveDraft(C, 'p1', p.ctx(), { text: 'one', photo: 'x' }).ops);
    p.write(planSaveDraft(C, 'p1', p.ctx(), { text: 'two', pick: null }).ops);
    expect(derivePair(p.snapshot(), p.ctx()).draft).toEqual({ text: 'two', pick: null });
  });
  it('a successful edit also clears what the composer autosaved', () => {
    const plan = planEdit(C, 'p1', { mine: part('a') }, ctx(), { text: 'n' });
    expect(plan.ops[2]).toMatchObject({ op: 'merge', id: 'p1.s.a', patch: { draft: null }, opts: { private: true } });
  });
});

describe('pair state machine on a fake server (both server orders of each race)', () => {
  const C = 'x.answers';
  function setup(defaults?: { lapseHours?: number | null }) {
    const server = new FakeServer();
    const a = new Phone<Body>(server, 'a', 'b', C, 'p1', defaults);
    const b = new Phone<Body>(server, 'b', 'a', C, 'p1', defaults);
    a.load(); b.load();
    return { server, a, b };
  }
  const st = (p: Phone<Body>) => derivePair(p.snapshot(), p.ctx());
  const seal = (p: Phone<Body>, text: string, teaser?: string) =>
    p.write(planSeal(C, 'p1', p.snapshot(), p.ctx(), { text }, teaser ? { teaser } : undefined).ops);
  const unsend = (p: Phone<Body>) => runCompareAndSet(p, (s, c) => planUnsend(C, 'p1', s, c));
  const edit = (p: Phone<Body>, text: string) => runCompareAndSet(p, (s, c) => planEdit(C, 'p1', s, c, { text }));

  it('A seals with a teaser: B sees the closed clam and the teaser, never the body', () => {
    const { a, b } = setup();
    seal(a, 'my secret', 'soup');
    b.pull();
    const sb = st(b);
    expect(sb.status).toBe('theirs-only');
    expect(sb.theirs).toEqual({ exists: true, teaser: 'soup' });
    expect(JSON.stringify(sb)).not.toContain('my secret');
    expect(st(a)).toMatchObject({ status: 'mine-only', waiting: 'partner' });
  });

  it('simultaneous seals in either order: both reach "both" and agree on revealedAt', () => {
    for (const first of ['a', 'b'] as const) {
      const { server, a, b } = setup();
      a.goOffline(); b.goOffline();
      server.now = T0 + 10; seal(a, 'from a');
      server.now = T0 + 25; seal(b, 'from b');
      server.now = T0 + 40;
      if (first === 'a') { a.goOnline(); b.goOnline(); a.pull(); } else { b.goOnline(); a.goOnline(); b.pull(); }
      for (const p of [a, b]) {
        const s = st(p);
        expect(s.status).toBe('both');
        expect(s.theirs?.via).toBe('pair');
        expect(s.revealedAt).toBe(T0 + 25);
        expect(s.mine?.locked).toBe(true);
      }
    }
  });

  it('A unsends while B seals, B first: A conflicts on the gate, re-derives and gets already-open', async () => {
    const { a, b } = setup();
    seal(a, 'from a');
    b.pull();
    seal(b, 'from b'); // lands on the server; A's cache is stale
    expect(st(a).mine?.locked).toBe(false);
    expect(await rejects(unsend(a))).toBe('already-open');
    expect(a.conflicts).toBe(1);
    expect(st(b).theirs?.body).toEqual({ text: 'from a' });
    expect(st(a).status).toBe('both');
  });

  it('A unsends while B seals, A first: A is gone, B reloads before reading and is mine-only', async () => {
    const { a, b } = setup();
    seal(a, 'from a');
    b.pull();
    b.goOffline();
    seal(b, 'from b'); // B's seal is still on B's phone
    expect(st(b)).toMatchObject({ status: 'both', waiting: 'sync' });
    expect(st(b).theirs?.body).toBeUndefined();
    await unsend(a); // reaches the server first
    expect(st(a)).toMatchObject({ status: 'empty', draft: { text: 'from a' } });
    b.goOnline();
    const sb = st(b);
    expect(sb.status).toBe('mine-only');
    expect(sb.theirs).toBeUndefined();
    expect(JSON.stringify(sb)).not.toContain('from a');
    // and A, on the next sync, simply sees B's sealed clam
    a.pull();
    expect(st(a).status).toBe('theirs-only');
  });

  it('A edits while B seals, B first: already-open', async () => {
    const { a, b } = setup();
    seal(a, 'first words');
    b.pull();
    seal(b, 'from b');
    expect(await rejects(edit(a, 'second words'))).toBe('already-open');
    b.pull();
    expect(st(b).theirs?.body).toEqual({ text: 'first words' });
  });

  it('A edits before B answers: B later reveals the edited text', async () => {
    const { server, a, b } = setup();
    seal(a, 'first words');
    server.now = T0 + 500;
    await edit(a, 'second words');
    expect(st(a).mine).toMatchObject({ body: { text: 'second words' }, sealedAt: T0, editedAt: T0 + 500 });
    b.pull();
    seal(b, 'from b');
    expect(st(b).theirs?.body).toEqual({ text: 'second words' });
  });

  it('an offline reader with a stale cached part never opens something already unsent', async () => {
    const { a, b } = setup();
    seal(a, 'from a');
    b.pull();
    b.goOffline();
    await unsend(a);
    seal(b, 'from b');
    const offline = st(b);
    expect(offline).toMatchObject({ status: 'both', waiting: 'sync' });
    expect(offline.theirs?.body).toBeUndefined();
    b.goOnline();
    expect(st(b)).toMatchObject({ status: 'mine-only', waiting: 'partner' });
  });

  it('send-mine-now versus seal: no conflict, both readable', () => {
    for (const first of ['release', 'seal'] as const) {
      const { a, b } = setup();
      seal(a, 'from a');
      b.pull();
      b.goOffline(); a.goOffline();
      a.write(planRelease(C, 'p1', a.snapshot(), a.ctx()).ops);
      seal(b, 'from b');
      if (first === 'release') { a.goOnline(); b.goOnline(); a.pull(); } else { b.goOnline(); a.goOnline(); b.pull(); }
      expect(st(a).theirs?.body).toEqual({ text: 'from b' });
      expect(st(b).theirs).toMatchObject({ body: { text: 'from a' }, via: 'released' });
      expect(st(a).mine?.openToPartner).toBe('released');
    }
  });

  it('send mine now: B reads without answering; then B answers and both are open', () => {
    const { a, b } = setup();
    seal(a, 'from a');
    a.write(planRelease(C, 'p1', a.snapshot(), a.ctx()).ops);
    b.pull();
    expect(st(b)).toMatchObject({ status: 'theirs-only', theirs: { via: 'released', body: { text: 'from a' } } });
    b.write(planMarkSeen(C, 'p1', b.snapshot(), b.ctx()).ops);
    seal(b, 'from b');
    expect(st(b).status).toBe('revealed'); // B goes straight to revealed
    a.pull();
    expect(st(a).status).toBe('both'); // A still gets the ceremony
  });

  it('two of my own devices seal offline: one part, last write wins', () => {
    const server = new FakeServer();
    const phone = new Phone<Body>(server, 'a', 'b', C, 'p1');
    const tablet = new Phone<Body>(server, 'a', 'b', C, 'p1');
    phone.goOffline(); tablet.goOffline();
    seal(phone, 'from the phone');
    seal(tablet, 'from the tablet');
    phone.goOnline(); tablet.goOnline(); phone.pull();
    expect([...server.rows.keys()].filter((k) => k.includes('.p.'))).toEqual([`${C}/p1.p.a`]);
    expect(st(phone).mine?.body).toEqual({ text: 'from the tablet' });
    expect(st(tablet).mine?.body).toEqual({ text: 'from the tablet' });
  });

  it('three conflicts in a row give "busy"', async () => {
    const { server, a } = setup();
    seal(a, 'from a');
    // something keeps bumping the gate between A's reload and A's send
    const realSend = a.send.bind(a);
    a.send = async (ops) => { server.apply([{ op: 'merge', coll: C, id: 'p1.g', patch: { touch: { z: server.now } } }], 'z'); return realSend(ops); };
    expect(await rejects(unsend(a))).toBe('busy');
    expect(a.conflicts).toBe(3);
    expect(st(a).mine?.body).toEqual({ text: 'from a' });
  });

  it('offline: edit and unsend refuse with "offline"; a pending part is flushed first when online', async () => {
    const { a } = setup();
    a.goOffline();
    seal(a, 'from a');
    expect(st(a).mine?.pending).toBe(true);
    expect(await rejects(unsend(a))).toBe('offline');
    expect(await rejects(edit(a, 'x'))).toBe('offline');
    a.isOnline = true; // back in range, outbox not delivered yet
    await unsend(a); // flushes, then compares and sets
    expect(st(a)).toMatchObject({ status: 'empty', draft: { text: 'from a' } });
  });

  it('unsend leaves no trace on the partner phone', async () => {
    const { a, b } = setup();
    seal(a, 'from a', 'soup');
    b.pull();
    expect(st(b).status).toBe('theirs-only');
    await unsend(a);
    b.pull();
    expect(st(b)).toEqual({ ready: true, status: 'empty' });
    expect([...b.cache.keys()].some((k) => k.includes('.s.a'))).toBe(false); // A's slip is private
  });

  it('seal after removeMine throws "removed"; the partner keeps theirs', () => {
    const { a, b } = setup();
    seal(a, 'from a'); b.pull(); seal(b, 'from b'); a.pull();
    a.write(planRemove(C, 'p1', a.snapshot(), a.ctx()).ops);
    expect(code(() => planSeal(C, 'p1', a.snapshot(), a.ctx(), { text: 'again' }))).toBe('removed');
    b.pull();
    const sb = st(b);
    expect(sb.theirs).toEqual({ exists: true, removed: true });
    expect(sb.mine?.body).toEqual({ text: 'from b' });
    expect(st(a).mine).toMatchObject({ removed: true, locked: true });
    expect(st(a).theirs?.body).toEqual({ text: 'from b' });
  });

  it('lapse with lapseHours 1: A locks at 59 min, a synced B reads at 60 min, an offline B waits for range', async () => {
    const { server, a, b } = setup({ lapseHours: 1 });
    seal(a, 'a letter, as it turns out');
    b.pull();
    server.now = T0 + 58 * 60_000;
    expect(st(a).mine?.locked).toBe(false);
    server.now = T0 + 59 * 60_000;
    expect(st(a).mine).toMatchObject({ locked: true, openToPartner: 'lapsed' });
    expect(await rejects(unsend(a))).toBe('already-open');
    expect(st(b).theirs?.body).toBeUndefined(); // there is no moment where A can edit and B can read
    server.now = T0 + 60 * 60_000;
    expect(st(b).theirs).toMatchObject({ via: 'lapsed', body: { text: 'a letter, as it turns out' } });
    b.goOffline();
    expect(st(b)).toMatchObject({ waiting: 'sync' });
    expect(st(b).theirs?.body).toBeUndefined();
    // B may still answer the letter
    b.goOnline();
    seal(b, 'a reply');
    expect(st(b).theirs?.via).toBe('pair');
  });

  it('a draft never reaches the partner phone and survives a reload', () => {
    const { server, a, b } = setup();
    a.write(planSaveDraft(C, 'p1', a.ctx(), { text: 'not ready yet' }).ops);
    b.pull();
    expect(st(b)).toEqual({ ready: true, status: 'empty' });
    expect(b.cache.size).toBe(0);
    const reloaded = new Phone<Body>(server, 'a', 'b', C, 'p1');
    reloaded.load();
    expect(st(reloaded).draft).toEqual({ text: 'not ready yet' });
  });
});
