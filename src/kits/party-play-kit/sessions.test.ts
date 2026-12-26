import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COLL, FLAGS, MAX_BANKED } from './config';
import { entryId, packId, draftId } from './ids';
import { seeded } from './barnacle';
import { onePhone, onePhoneCursor, onePhoneView } from './one-phone';
import { idle } from './runtime';
import type { Runtime } from './runtime';
import { draftSteps, stepView } from './sealed-logic';
import { sealOn, unsealOn } from './sealed';
import { readSession } from './session-docs';
import { bucketsOf, cursorOf, listsOf } from './session-logic';
import { createSessionOn, ensureHandoffSessionOn, markWatchedOn, withdrawOn } from './sessions';
import { finishPlayOn } from './finish';
import { comparePairs, tally } from './scoring';
import { FakeRaft } from './testing/fakeRaft';
import type { DraftDoc, NewSession, PackDoc, PartySession } from './types';
import type { AnySealed } from './sealed-logic';

let raft: FakeRaft;
let A: Runtime;
let B: Runtime;
const init = (over: Partial<NewSession<unknown, unknown>> = {}): NewSession<unknown, unknown> => ({
  moduleId: 'party-rather', mode: 'classic', pace: 'async', reveal: 'per-step', config: {}, steps: ['x', 'y', 'z'], ...over,
});
const see = (rt: Runtime, s: { id: string }): PartySession => readSession(rt, s.id)!;
const view = (rt: Runtime, s: { id: string }, step: number) => {
  const { docs } = rt.ports;
  const who = rt.partner!;
  return stepView(see(rt, s), step, {
    own: docs.get<AnySealed>(COLL.entries, entryId(s.id, step, rt.me)),
    their: docs.get<AnySealed>(COLL.entries, entryId(s.id, step, who)),
    ownPack: docs.get<PackDoc>(COLL.entries, packId(s.id, rt.me)),
    ownDraft: docs.get<DraftDoc>(COLL.entries, draftId(s.id, rt.me)),
    theirPack: docs.get<PackDoc>(COLL.entries, packId(s.id, who)),
  }, who);
};
const cursor = (rt: Runtime, s: { id: string }) => cursorOf(see(rt, s), rt.me,
  draftSteps(rt.ports.docs.get<DraftDoc>(COLL.entries, draftId(s.id, rt.me))));
const lists = (rt: Runtime) => listsOf(rt.ports.docs.list<never>(COLL.sessions).map((d) => readSession(rt, d.id)!), rt.me, rt.partner);
const settle = async (): Promise<void> => { await raft.settle(); await idle(); await raft.settle(); };
const both = (s: PartySession) => ({ tier: 'standard' as const, outcome: { kind: 'shared' as const }, participants: [A.me, B.me], summary: { n: s.steps.length } });

beforeEach(() => {
  raft = new FakeRaft();
  A = raft.a.runtime();
  B = raft.b.runtime();
});

describe('the reference flow (acceptance 3)', () => {
  it('seals apart, pops for whoever is there, and pays each of them once', async () => {
    raft.b.setOnline(false);
    const s = await createSessionOn(A, init());
    for (const i of [0, 1, 2]) await sealOn(A, s.id, i, `a${i}`, { prediction: 'p', note: ` because ${i} ` });
    const second = await createSessionOn(A, init());
    await sealOn(A, second.id, 0, 'a');
    await settle();
    expect(cursor(A, s)).toEqual({ phase: 'waiting', step: -1 });
    expect(lists(A).mineWaiting).toHaveLength(2);
    expect(lists(A).banked).toBe(2);

    raft.b.setOnline(true);
    await settle();
    expect(lists(B).forMe.map((x) => x.id)).toEqual([s.id, second.id]);
    const before = view(B, s, 0);
    expect(before.partnerSealed).toBe(true);
    expect(before.revealed).toBe(false);
    expect(before.partner).toBeUndefined();
    expect(B.ports.docs.get(COLL.entries, entryId(s.id, 0, A.me))).toMatchObject({ locked: true, data: null });

    raft.a.setOnline(false);
    await sealOn(B, s.id, 0, 'b0');
    await settle();
    const after = view(B, s, 0);
    expect(after.revealed).toBe(true);
    expect(after.partner).toMatchObject({ step: 0, memberId: A.me, answer: 'a0', prediction: 'p', note: 'because 0' });
    expect(cursor(B, s)).toEqual({ phase: 'reveal', step: 0 });
    await markWatchedOn(B, s.id, [0]);
    expect(cursor(B, s)).toEqual({ phase: 'answer', step: 1 });
    for (const i of [1, 2]) { await sealOn(B, s.id, i, `b${i}`); await settle(); await markWatchedOn(B, s.id, [i]); }
    expect(cursor(B, s)).toEqual({ phase: 'done', step: -1 });
    const rb = await finishPlayOn(B, see(B, s), both(s));
    expect(rb).toEqual({ shells: 4, bondXp: 2, pearls: 1, capped: false });
    await settle();

    raft.a.setOnline(true);
    await settle();
    expect(see(A, s).status).toBe('finished');
    expect(lists(A).toReveal.map((x) => x.id)).toContain(s.id);
    for (const i of [0, 1, 2]) {
      expect(cursor(A, s)).toEqual({ phase: 'reveal', step: i });
      expect(view(A, s, i).partner).toEqual(view(B, s, i).mine);
      expect(view(A, s, i).mine).toEqual(view(B, s, i).partner);
      await markWatchedOn(A, s.id, [i]);
    }
    expect(cursor(A, s)).toEqual({ phase: 'done', step: -1 });
    const ra = await finishPlayOn(A, see(A, s), both(s));
    expect(ra).toEqual({ shells: 4, bondXp: 2, pearls: 1, capped: false });
    const paid = raft.grants.size;
    expect(await finishPlayOn(A, see(A, s), both(s))).toEqual(ra);
    expect(await finishPlayOn(B, see(B, s), both(s))).toEqual(rb);
    expect(raft.grants.size).toBe(paid);
    expect([...raft.grants.values()].filter((g) => g.pearls)).toHaveLength(1);
    expect(see(A, s).summary).toEqual({ n: 3 });
  });

  it('closes the bubble offline and pops on reconnect with no further taps', async () => {
    const s = await createSessionOn(A, init({ steps: ['x'] }));
    await sealOn(A, s.id, 0, 'a');
    await settle();
    raft.b.setOnline(false);
    await sealOn(B, s.id, 0, 'b');
    expect(view(B, s, 0)).toMatchObject({ delivery: 'queued', revealed: false, partnerSealed: true });
    raft.b.setOnline(true);
    await settle();
    expect(view(B, s, 0)).toMatchObject({ delivery: 'sent', revealed: true, partner: { answer: 'a' } });
    expect(view(A, s, 0)).toMatchObject({ revealed: true, partner: { answer: 'b' } });
  });

  it('reveals for every order of sealing', async () => {
    for (const order of ['AB', 'BA'] as const) {
      for (const offline of ['none', 'A', 'B', 'AB']) {
        raft = new FakeRaft();
        A = raft.a.runtime();
        B = raft.b.runtime();
        const s = await createSessionOn(A, init({ steps: ['x'] }));
        await settle();
        if (offline.includes('A')) raft.a.setOnline(false);
        if (offline.includes('B')) raft.b.setOnline(false);
        for (const who of order) await sealOn(who === 'A' ? A : B, s.id, 0, who);
        await settle();
        raft.a.setOnline(true);
        raft.b.setOnline(true);
        await settle();
        expect([view(A, s, 0).partner?.answer, view(B, s, 0).partner?.answer], `${order} ${offline}`).toEqual(['B', 'A']);
        expect(see(A, s).status).toBe('revealed');
      }
    }
  });
});

describe('creating', () => {
  it.each([
    [{ moduleId: 'us-lists' }, 'invalid'], [{ mode: 'No Good' }, 'invalid'], [{ steps: [] }, 'invalid'],
    [{ steps: Array(21).fill('x') }, 'invalid'], [{ steps: Array(61).fill('x'), reveal: 'per-session' as const }, 'invalid'],
    [{ config: { big: 'x'.repeat(16000) } }, 'invalid'], [{ pace: 'one-phone' as const }, 'one-phone-off'],
    [{ id: 'no spaces please' }, 'invalid'], [{ id: 'x'.repeat(75) }, 'invalid'],
  ])('refuses %o', async (over, code) => {
    await expect(createSessionOn(A, init(over))).rejects.toMatchObject({ code });
    expect(raft.rows.size).toBe(0);
  });

  it('fills in the defaults', async () => {
    const s = await createSessionOn(A, init());
    expect(s).toMatchObject({ setting: 'apart', status: 'collecting', sealed: {}, watched: {}, revealedSteps: [], createdBy: A.me });
    expect(s.seed).toBeTruthy();
    expect((await createSessionOn(A, init({ pace: 'live' }))).setting).toBe('together');
  });

  it('lets the partner join a session with a fixed id instead of making a second one', async () => {
    const s = await createSessionOn(A, init({ id: 'fixed', steps: ['a'] }));
    await settle();
    expect(await createSessionOn(B, init({ id: 'fixed', steps: ['b'] }))).toEqual({ ...s, createdBy: A.me });
  });

  it('works alone, before the partner has joined', async () => {
    raft.paired = false;
    const s = await createSessionOn(A, init({ steps: ['x'] }));
    await sealOn(A, s.id, 0, 'a');
    await settle();
    expect(cursor(A, s).phase).toBe('waiting');
    const r = await finishPlayOn(A, see(A, s), { tier: 'quick', outcome: { kind: 'shared' }, participants: [A.me] });
    expect(r).toMatchObject({ shells: 1, pearls: 0 });
    expect(raft.noticesSent).toEqual([]);
  });
});

describe('the bank (acceptance 4)', () => {
  it('holds three, untouched ones included, and opens again when the partner seals', async () => {
    const made: PartySession[] = [];
    for (let i = 0; i < MAX_BANKED; i++) made.push(await createSessionOn(A, init({ steps: ['x'] })));
    expect(lists(A).banked).toBe(3);
    await expect(createSessionOn(A, init())).rejects.toMatchObject({ code: 'bank-full' });
    for (const s of made) await sealOn(A, s.id, 0, 'a');
    await settle();
    await expect(createSessionOn(A, init())).rejects.toMatchObject({ code: 'bank-full' });
    await createSessionOn(A, init({ pace: 'live' }));
    await createSessionOn(A, init({ moduleId: 'party-fishy' }));
    await createSessionOn(B, init());
    await sealOn(B, made[0]!.id, 0, 'b');
    await settle();
    expect(listsOf(lists(A).mineWaiting, A.me, B.me).banked).toBe(2);
    await expect(createSessionOn(A, init())).resolves.toBeTruthy();
  });
});

describe('sealing', () => {
  it('keeps the first answer, even for two taps in the same frame (acceptance 5)', async () => {
    const s = await createSessionOn(A, init());
    await Promise.all([sealOn(A, s.id, 0, 'first'), sealOn(A, s.id, 0, 'second')]);
    await sealOn(A, s.id, 0, 'third');
    await settle();
    expect(view(A, s, 0).mine?.answer).toBe('first');
    expect(raft.rows.get(`${COLL.entries}\n${entryId(s.id, 0, A.me)}`)?.rev).toBe(1);
  });

  it('moves on when both seal nothing, on both phones, and counts it nowhere (acceptance 22)', async () => {
    const s = await createSessionOn(A, init());
    for (const rt of [A, B]) { await sealOn(rt, s.id, 0, null); await settle(); }
    for (const rt of [A, B]) {
      expect(cursor(rt, s)).toEqual({ phase: 'reveal', step: 0 });
      await markWatchedOn(rt, s.id, [0]);
      expect(cursor(rt, s)).toEqual({ phase: 'answer', step: 1 });
      const v = view(rt, s, 0);
      expect(tally(comparePairs([v.mine!], [v.partner!]))).toMatchObject({ answered: 0, same: 0 });
    }
  });

  it('closes an early finish for both: revealed steps stay, open ones never open (acceptance 22)', async () => {
    const s = await createSessionOn(A, init({ pace: 'live' }));
    for (const rt of [A, B]) { await sealOn(rt, s.id, 0, rt.me); await settle(); }
    await sealOn(A, s.id, 1, 'only mine');
    await settle();
    await markWatchedOn(A, s.id, [0]);
    await finishPlayOn(A, see(A, s), both(s));
    await settle();
    expect(cursor(A, s)).toEqual({ phase: 'done', step: -1 });
    expect(cursor(B, s)).toEqual({ phase: 'reveal', step: 0 });
    await markWatchedOn(B, s.id, [0]);
    expect(cursor(B, s)).toEqual({ phase: 'done', step: -1 });
    for (const step of [1, 2]) await expect(sealOn(B, s.id, step, 'late')).rejects.toMatchObject({ code: 'not-ready' });
    expect(view(B, s, 1)).toMatchObject({ revealed: false });
    expect(view(B, s, 1).partner).toBeUndefined();
  });

  it('refuses what cannot be sealed', async () => {
    const s = await createSessionOn(A, init());
    await expect(sealOn(A, 'nope', 0, 1)).rejects.toMatchObject({ code: 'missing' });
    for (const step of [-1, 3, 0.5]) await expect(sealOn(A, s.id, step, 1)).rejects.toMatchObject({ code: 'invalid' });
    await expect(sealOn(A, s.id, 0, 'x'.repeat(1100))).rejects.toMatchObject({ code: 'invalid' });
    raft.days(31);
    await expect(sealOn(A, s.id, 0, 1)).rejects.toMatchObject({ code: 'not-ready' });
  });

  it('cuts notes by code points, so an emoji is never split', async () => {
    const s = await createSessionOn(A, init());
    await sealOn(A, s.id, 0, 1, { note: '\u{1F9A6}'.repeat(90) });
    expect(Array.from(view(A, s, 0).mine!.note!)).toHaveLength(80);
    await sealOn(A, s.id, 1, 1, { note: '   ' });
    expect(view(A, s, 1).mine).not.toHaveProperty('note');
  });

  it('treats a skip as an answer', async () => {
    const s = await createSessionOn(A, init({ steps: ['x'] }));
    await sealOn(A, s.id, 0, null);
    await settle();
    await sealOn(B, s.id, 0, 'b');
    await settle();
    expect(view(B, s, 0)).toMatchObject({ revealed: true, partner: { answer: null } });
  });

  it('ignores "watched" for steps that are not revealed', async () => {
    const s = await createSessionOn(A, init());
    await sealOn(A, s.id, 0, 'a');
    await markWatchedOn(A, s.id);
    await markWatchedOn(A, s.id, [0]);
    expect(see(A, s).watched).toEqual({});
  });
});

describe('unsealing (acceptance 6)', () => {
  it('takes an answer back while the partner has not sealed', async () => {
    const s = await createSessionOn(A, init());
    await sealOn(A, s.id, 0, 'old');
    await sealOn(A, s.id, 1, 'keep');
    await settle();
    expect(view(A, s, 0).recallable).toBe(true);
    await unsealOn(A, s.id, 0);
    await settle();
    expect(see(B, s).sealed[A.me]).toEqual([1]);
    expect(view(B, s, 0).partnerSealed).toBe(false);
    await sealOn(A, s.id, 0, 'new');
    await settle();
    await sealOn(B, s.id, 0, 'b');
    await settle();
    expect(view(B, s, 0).partner?.answer).toBe('new');
    await unsealOn(A, s.id, 2); // nothing there: nothing happens
  });

  it('is too late once the partner has sealed, and needs a connection', async () => {
    const s = await createSessionOn(A, init());
    await sealOn(A, s.id, 0, 'a');
    await sealOn(A, s.id, 1, 'a');
    await settle();
    await sealOn(B, s.id, 0, 'b');
    await settle();
    await expect(unsealOn(A, s.id, 0)).rejects.toMatchObject({ code: 'too-late' });
    expect(raft.rows.get(`${COLL.entries}\n${entryId(s.id, 0, A.me)}`)?.rev, 'nothing was even tried').toBe(1);
    raft.a.setOnline(false);
    await expect(unsealOn(A, s.id, 1)).rejects.toMatchObject({ code: 'offline' });
    await sealOn(A, s.id, 2, 'queued');
    await expect(unsealOn(A, s.id, 2)).rejects.toMatchObject({ code: 'offline' });
  });

  it.each([[false, 'per-step'], [true, 'per-step'], [false, 'per-session'], [true, 'per-session']] as const)(
    'loses the race gracefully (reveal bumps rev: %s, %s)', async (bumps, reveal) => {
      raft.revealBumpsRev = bumps;
      const s = await createSessionOn(A, init({ steps: ['x'], reveal }));
      await sealOn(A, s.id, 0, 'a');
      await settle();
      raft.a.hold();
      const late = expect(unsealOn(A, s.id, 0)).rejects.toMatchObject({ code: 'too-late' });
      await raft.settle();
      await sealOn(B, s.id, 0, 'b');
      await raft.settle();
      raft.a.release();
      await late;
      await settle();
      expect(view(A, s, 0)).toMatchObject({ revealed: true, mine: { answer: 'a' }, partner: { answer: 'b' } });
      expect(view(B, s, 0)).toMatchObject({ revealed: true, mine: { answer: 'b' }, partner: { answer: 'a' } });
      expect(see(A, s).status).toBe('revealed');
    });
});

describe('taking an answer back when the server\'s answer is lost', () => {
  // "No answer" is not "did not happen": the round must be playable either way.
  it.each(['per-step', 'per-session'] as const)('leaves a round both can still play (%s)', async (reveal) => {
    const s = await createSessionOn(A, init({ steps: ['x', 'y'], reveal }));
    for (const i of [0, 1]) await sealOn(A, s.id, i, `a${i}`);
    await settle();
    raft.a.mute = true;
    await expect(unsealOn(A, s.id, 0)).rejects.toMatchObject({ code: 'offline' });
    raft.a.mute = false;
    await settle();
    expect(cursor(A, s)).toEqual({ phase: 'answer', step: 0 });
    expect(view(A, s, 1).mine?.answer).toBe('a1');
    expect(view(B, s, 0).partnerSealed).toBe(false);
    await sealOn(A, s.id, 0, 'again');
    for (const i of [0, 1]) await sealOn(B, s.id, i, `b${i}`);
    await settle();
    expect(see(A, s).status).toBe('revealed');
    for (const i of [0, 1]) expect(view(B, s, i)).toMatchObject({ revealed: true, partner: { answer: ['again', 'a1'][i] } });
  });
});

describe('answers that cross each other', () => {
  /** Watch and answer whatever the cursors ask for until nobody has anything left to do. */
  const playOut = async (s: PartySession): Promise<void> => {
    for (let turn = 0; turn < 20; turn++) {
      for (const rt of [A, B]) {
        const next = cursor(rt, s);
        if (next.phase === 'answer') await sealOn(rt, s.id, next.step, 'late');
        if (next.phase === 'reveal') {
          const steps = s.reveal === 'per-step' ? [next.step] : s.steps.map((_, i) => i);
          for (const i of steps) expect(view(rt, s, i).partner, 'a reveal has something in it').toBeDefined();
          await markWatchedOn(rt, s.id, steps);
        }
        await raft.settle();
      }
    }
  };
  const agree = (s: PartySession): void => {
    for (const i of s.steps.keys()) {
      const [a, b] = [view(A, s, i), view(B, s, i)];
      expect([a.mine, a.partner]).toEqual([b.partner, b.mine]);
    }
  };

  it.each(['per-step', 'per-session'] as const)('seals the rest in one go, as "wrap it up here" does (%s)', async (reveal) => {
    const s = await createSessionOn(A, init({ reveal, steps: ['w', 'x', 'y', 'z'] }));
    await sealOn(A, s.id, 0, 'yes');
    await settle();
    await Promise.all([1, 2, 3].map((i) => sealOn(A, s.id, i, null)));
    await settle();
    expect(see(B, s).sealed[A.me]).toEqual([0, 1, 2, 3]);
    expect(cursor(A, s)).toEqual({ phase: 'waiting', step: -1 });
    expect(raft.noticesSent).toHaveLength(1);
    await Promise.all([0, 1, 2, 3].map((i) => sealOn(B, s.id, i, `b${i}`)));
    await settle();
    expect(see(A, s).status).toBe('revealed');
    await Promise.all([0, 1, 2, 3].map((i) => markWatchedOn(B, s.id, [i])));
    expect(cursor(B, s).phase).toBe('done');
    agree(s);
  });

  it('adds up what one member sealed on two devices', async () => {
    const s = await createSessionOn(A, init());
    await settle();
    const tablet = raft.linkDevice(A.me);
    raft.a.setOnline(false);
    await sealOn(A, s.id, 0, 'phone');
    await sealOn(tablet.runtime(), s.id, 1, 'tablet');
    await settle();
    raft.a.setOnline(true);
    await settle();
    expect(see(B, s).sealed[A.me]).toEqual([0, 1]);
    expect(cursor(A, s)).toEqual({ phase: 'answer', step: 2 });
  });

  it('keeps a step sealed while another one was being taken back', async () => {
    const s = await createSessionOn(A, init());
    await sealOn(A, s.id, 0, 'a0');
    await settle();
    raft.a.hold();
    const late = expect(unsealOn(A, s.id, 0)).rejects.toMatchObject({ code: 'too-late' });
    await raft.settle();
    await sealOn(A, s.id, 1, 'a1');
    await sealOn(B, s.id, 0, 'b0');
    await raft.settle();
    raft.a.release();
    await late;
    await settle();
    expect(see(B, s).sealed[A.me]).toEqual([0, 1]);
    expect(view(B, s, 0).partner?.answer).toBe('a0');
  });

  it('mends a round whose list lost a step before steps had keys of their own', async () => {
    const s = await createSessionOn(A, init());
    for (const i of [0, 1]) await sealOn(A, s.id, i, `a${i}`);
    await A.ports.docs.merge(COLL.sessions, s.id, { sealed: { [A.me]: [1] } });
    await settle();
    expect(cursor(A, s)).toEqual({ phase: 'answer', step: 0 });
    await sealOn(A, s.id, 0, 'ignored');
    await settle();
    expect(see(B, s).sealed[A.me]).toEqual([0, 1]);
    expect(view(A, s, 0).mine?.answer).toBe('a0');
  });

  it.each(['per-step', 'per-session'] as const)('never gets stuck, whatever the order and the connection (%s)', async (reveal) => {
    for (let n = 0; n < 150; n++) {
      raft = new FakeRaft();
      A = raft.a.runtime();
      B = raft.b.runtime();
      const r = seeded(`${reveal}${n}`);
      const s = await createSessionOn(A, init({ reveal }));
      await settle();
      const phones = [raft.a, raft.b];
      const work: Promise<unknown>[] = [];
      const refused = (err: { code?: string }): void => { if (!['too-late', 'offline'].includes(err.code ?? '')) throw err; };
      for (let k = 0; k < 25; k++) {
        const who = r.int(0, 1);
        const rt = [A, B][who]!;
        const phone = phones[who]!;
        const what = r.next();
        const step = r.int(0, 2);
        if (what < 0.4) work.push(sealOn(rt, s.id, step, `${who}.${k}`));
        else if (what < 0.5) work.push(...[0, 1, 2].map((i) => sealOn(rt, s.id, i, null)));
        else if (what < 0.75) work.push(unsealOn(rt, s.id, step).catch(refused));
        else if (what < 0.87) phone.setOnline(!phone.online);
        else if (phone.held) phone.release();
        else phone.hold();
        await raft.settle();
      }
      for (const phone of phones) { phone.release(); phone.setOnline(true); }
      await Promise.all(work);
      await settle();
      await playOut(s);
      expect([cursor(A, s).phase, cursor(B, s).phase], `round ${n}`).toEqual(['done', 'done']);
      agree(s);
    }
  }, 60_000);
});

describe('per-session (acceptance 7)', () => {
  it('shows the partner nothing until everything is answered, then opens as one', async () => {
    const s = await createSessionOn(A, init({ reveal: 'per-session' }));
    await settle();
    const untouched = JSON.stringify(see(B, s));
    await sealOn(A, s.id, 0, 'a0');
    await sealOn(A, s.id, 1, null);
    await settle();
    expect(JSON.stringify(see(B, s))).toBe(untouched);
    expect(B.ports.docs.list(COLL.entries)).toEqual([]);
    expect(view(A, s, 1).mine).toMatchObject({ answer: null, step: 1 });
    expect(cursor(A, s)).toEqual({ phase: 'answer', step: 2 });

    await unsealOn(A, s.id, 0);
    expect(cursor(A, s)).toEqual({ phase: 'answer', step: 0 });
    await sealOn(A, s.id, 0, 'better');
    await sealOn(A, s.id, 2, { nested: null });
    await settle();
    expect(cursor(A, s).phase).toBe('waiting');
    expect(A.ports.docs.get(COLL.entries, draftId(s.id, A.me))).toBeUndefined();
    expect(bucketsOf(see(B, s), B.me, A.me).forMe).toBe(true);
    expect(view(B, s, 0)).toMatchObject({ partnerSealed: true, revealed: false });
    expect(raft.noticesSent).toHaveLength(1);

    for (const i of [0, 1, 2]) await sealOn(B, s.id, i, `b${i}`);
    await settle();
    expect(cursor(B, s)).toEqual({ phase: 'reveal', step: 0 });
    expect([0, 1, 2].map((i) => view(B, s, i).partner?.answer)).toEqual(['better', null, { nested: null }]);
    await markWatchedOn(B, s.id);
    expect(cursor(B, s).phase).toBe('done');
  });

  it('gives the other answers back when a committed pack is reopened', async () => {
    const s = await createSessionOn(A, init({ reveal: 'per-session' }));
    for (const i of [0, 1, 2]) await sealOn(A, s.id, i, i === 0 ? null : i);
    await settle();
    await unsealOn(A, s.id, 1);
    await settle();
    expect(cursor(A, s)).toEqual({ phase: 'answer', step: 1 });
    expect(view(A, s, 0).mine?.answer).toBe(null);
    expect(bucketsOf(see(B, s), B.me, A.me).forMe).toBe(false);
    await sealOn(A, s.id, 1, 'again');
    await settle();
    for (const i of [0, 1, 2]) await sealOn(B, s.id, i, i);
    await settle();
    expect(view(B, s, 1).partner?.answer).toBe('again');
  });
});

describe('withdrawing', () => {
  it('is the creator\'s, and only while the partner has sealed nothing', async () => {
    const s = await createSessionOn(A, init());
    await sealOn(A, s.id, 0, 'a');
    await settle();
    await expect(withdrawOn(B, s.id)).rejects.toMatchObject({ code: 'invalid' });
    await withdrawOn(A, s.id);
    await settle();
    expect(see(B, s).status).toBe('archived');
    expect(A.ports.docs.list(COLL.entries)).toEqual([]);

    const t = await createSessionOn(A, init());
    await settle();
    raft.a.hold();
    const late = expect(withdrawOn(A, t.id)).rejects.toMatchObject({ code: 'too-late' });
    await raft.settle();
    await sealOn(B, t.id, 0, 'b');
    await raft.settle();
    raft.a.release();
    await late;
    expect(see(A, t).status).toBe('collecting');
    raft.a.setOnline(false);
    const u = await createSessionOn(A, init());
    await expect(withdrawOn(A, u.id)).rejects.toMatchObject({ code: 'offline' });
  });
});

describe('Moonpath stages (acceptance 15)', () => {
  const launch = { playlistId: 'night1', stepIndex: 2, returnTo: '/f/party-date-night/n/night1' };
  const make = (steps: string[]) => vi.fn(async () => ({
    moduleId: 'party-rather', mode: 'classic', pace: 'live' as const, reveal: 'per-step' as const, config: {}, steps,
  }));
  it('deals once when both arrive together', async () => {
    const [ma, mb] = [make(['a']), make(['b'])];
    const [sa, again, sb] = await Promise.all([
      ensureHandoffSessionOn(A, launch, ma), ensureHandoffSessionOn(A, launch, ma), ensureHandoffSessionOn(B, launch, mb),
    ]);
    expect(sa.id).toBe('ho.night1.2');
    expect(again).toBe(sa);
    expect([sa.steps, sb.steps]).toEqual([['a'], ['a']]);
    expect([ma.mock.calls.length, mb.mock.calls.length]).toEqual([1, 0]);
    expect(sb.launch).toEqual(launch);
  });
  it('has the second phone deal when the first never shows up, and still ends in one session', async () => {
    vi.useFakeTimers();
    try {
      raft.a.setOnline(false);
      const mb = make(['b']);
      const job = ensureHandoffSessionOn(B, launch, mb);
      await vi.advanceTimersByTimeAsync(4100);
      expect((await job).steps).toEqual(['b']);
      const ma = make(['a']);
      const refused = expect(ensureHandoffSessionOn(A, launch, ma)).rejects.toMatchObject({ code: 'offline' });
      await vi.advanceTimersByTimeAsync(3000);
      await refused;
      expect(ma, 'cards dealt offline would be used up for nothing').not.toHaveBeenCalled();
      raft.a.setOnline(true);
      expect((await ensureHandoffSessionOn(A, launch, make(['a']))).steps).toEqual(['b']);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a Moonpath stage opened before the line is up', () => {
  const launch = { playlistId: 'night2', stepIndex: 0, returnTo: '/f/party-date-night/n/night2' };
  it('waits a moment for the connection instead of giving up, and then deals once', async () => {
    vi.useFakeTimers();
    try {
      raft.a.setOnline(false);
      const make = vi.fn(async () => ({ moduleId: 'party-rather', mode: 'classic', pace: 'live' as const, reveal: 'per-step' as const, config: {}, steps: ['a'] }));
      const job = ensureHandoffSessionOn(A, launch, make);
      await vi.advanceTimersByTimeAsync(500);
      expect(make).not.toHaveBeenCalled();
      raft.a.setOnline(true);
      await vi.advanceTimersByTimeAsync(500);
      expect((await job).steps).toEqual(['a']);
      expect(make).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('one phone (behind the flag)', () => {
  const flags = FLAGS as { onePhone: boolean };
  it('keeps everything in memory until the finish, then pays both', async () => {
    flags.onePhone = true;
    try {
      const s = await createSessionOn(A, init({ pace: 'one-phone', steps: ['x', 'y'] }));
      expect(raft.rows.size).toBe(0);
      await sealOn(A, s.id, 0, 'a', {}, A.me);
      expect(onePhoneView(onePhone.get(s.id)!, 0, B.me)).toEqual({ partnerSealed: true, revealed: false });
      await unsealOn(A, s.id, 0, A.me);
      await sealOn(A, s.id, 0, 'a2', {}, A.me);
      await sealOn(A, s.id, 0, 'b', {}, B.me);
      await expect(unsealOn(A, s.id, 0, A.me)).rejects.toMatchObject({ code: 'too-late' });
      expect(onePhoneView(onePhone.get(s.id)!, 0, B.me)).toMatchObject({ revealed: true, partner: { answer: 'a2' }, mine: { answer: 'b' } });
      expect(onePhoneCursor(onePhone.get(s.id)!)).toEqual({ phase: 'reveal', step: 0 });
      await markWatchedOn(A, s.id, [0]);
      expect(onePhoneCursor(onePhone.get(s.id)!)).toEqual({ phase: 'answer', step: 1 });
      for (const who of [A.me, B.me]) await sealOn(A, s.id, 1, null, {}, who);
      await markWatchedOn(A, s.id);
      expect(onePhoneCursor(onePhone.get(s.id)!).phase).toBe('done');
      expect(raft.rows.size).toBe(0);
      await finishPlayOn(A, onePhone.get(s.id)!.session, both(s));
      await settle();
      expect([...raft.grants.keys()].sort()).toEqual([`party:${s.id}:aa`, `party:${s.id}:bb`, 'party:pair:2026-06-10'].sort());
      expect(onePhone.get(s.id)).toBeUndefined();
      expect(see(B, s)).toMatchObject({ status: 'finished', summary: { n: 2 } });
      expect(cursor(B, s).phase).toBe('done');
      expect(raft.a.list(COLL.entries)).toEqual([]);
      expect(raft.noticesSent).toEqual([]);
    } finally {
      flags.onePhone = false;
    }
  });
});

describe('a stale session (acceptance 17)', () => {
  it('drifts away without a write or a notice', async () => {
    const s = await createSessionOn(A, init());
    await sealOn(A, s.id, 0, 'a');
    await settle();
    const [rows, sent] = [JSON.stringify([...raft.rows]), raft.noticesSent.length];
    raft.days(30.5);
    expect(see(A, s).status).toBe('archived');
    for (const rt of [A, B]) expect(lists(rt)).toMatchObject({ forMe: [], mineWaiting: [], toReveal: [], resumable: [], recent: [], banked: 0 });
    await settle();
    expect(JSON.stringify([...raft.rows])).toBe(rows);
    expect(raft.noticesSent).toHaveLength(sent);
  });
});

