// Two pretend phones on one pretend server: the operations end to end, without a browser.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lintCopy } from '@/core/copy';
import { COLL, PREFS, RESEND_AFTER_MS, draftId, type PlanksDoc, type WelcomeDraft } from '../docs';
import { basketOf, stillWrapped } from '../logic/basket';
import { deriveCrates } from '../logic/journey';
import { askMe, pairStateOf } from '../logic/pairing';
import type { PlankFacts } from '../logic/planks';
import { answerFirst, chooseQuestion, handOver, openBasket, saveDraft, tuck, untuck } from '../ops/basket';
import { latchPlanks, openAllCrates, openCrate, openersOf } from '../ops/journey';
import { confirmYes, declinePartner, joinRaft, launchRaft, liveCode, pairedLine, readPendingCode, retryConfirm, savePendingCode, shareInvite, switchRaft } from '../ops/pairing';
import { continueRestart, makePlan, restartPlan } from '../ops/restart';
import { settle } from '../ops/settle';
import { answerDoc, journeyDoc, myDoc, planksDoc, readBasket } from '../ops/store';
import type { MemberSetup } from '../ports';
import { makePhone, type Phone, type PhoneOptions } from '../testing/phone';
import { FakeServer, HOUR } from '../testing/server';

const ADA: MemberSetup = { name: 'Ada', color: '#e2654a', otter: { fur: '#5f707b', belly: '#e4e9e6' } };
const BO: MemberSetup = { name: 'Bo', color: '#3f7fbf', otter: { fur: '#c88c42', belly: '#fcebc8' } };

let server: FakeServer;
let a: Phone;
let b: Phone;
const setup = (oa: PhoneOptions = {}, ob: PhoneOptions = {}) => {
  server = new FakeServer();
  a = makePhone(server, oa);
  b = makePhone(server, ob);
};
const launch = async () => {
  expect((await launchRaft(a.env, { raftName: 'The Kelp Knot', me: ADA })).ok).toBe(true);
  return a.raft()?.code?.code ?? '';
};
const join = async (code: string, attemptId = 'try-1') => joinRaft(b.env, { code, me: BO, attemptId });
const aboard = async () => expect((await join(await launch())).ok).toBe(true);
const raftOf = (p: Phone) => {
  const raft = p.env.identity.raft();
  if (!raft) throw new Error('no Raft');
  return raft;
};
const pearls = () => (a.raft()?.grants ?? []).reduce((n, g) => n + g.pearls, 0);
const grants = (key: string) => (a.raft()?.grants ?? []).filter((g) => g.key === key);

beforeEach(() => setup());

describe('launch, join, confirm', () => {
  it('launching gives a live code, a journey and an otter plank', async () => {
    const code = await launch();
    expect(code).toHaveLength(6);
    expect(pairStateOf(raftOf(a))).toBe('solo-float');
    expect(journeyDoc(a.env)).toMatchObject({ launched: true, startedAt: raftOf(a).createdAt });
    expect(planksDoc(a.env, a.me() ?? '')).toEqual({ otter: true });
    expect(grants('milestone.otter-made')).toHaveLength(1);
  });
  it('offline, nothing is made', async () => {
    a.set({ offline: true });
    expect(await launchRaft(a.env, { raftName: 'X', me: ADA })).toEqual({ ok: false, reason: 'offline' });
    expect(server.rafts.size).toBe(0);
  });
  it('the joiner is aboard at once, the first member is asked, both see one state', async () => {
    await aboard();
    expect([pairStateOf(raftOf(a)), pairStateOf(raftOf(b))]).toEqual(['awaiting-confirm', 'awaiting-confirm']);
    expect([askMe(raftOf(a)), askMe(raftOf(b))]).toEqual([true, false]);
    expect(a.raft()?.notices).toMatchObject([{ to: a.me(), kind: 'pair.joined', title: 'Bo joined the Raft', count: 1 }]);
  });
  it('a lost answer followed by a retry ends in one seat and one notice', async () => {
    const code = await launch();
    b.loseNextJoinAnswer();
    expect(await join(code)).toEqual({ ok: false, reason: 'offline' });
    expect(readPendingCode(b.env)).toBe(code);
    expect((await join(code)).ok).toBe(true);
    expect(a.raft()?.members).toHaveLength(2);
    expect(a.raft()?.notices).toMatchObject([{ count: 1 }]);
    expect(readPendingCode(b.env)).toBeUndefined();
  });
  it('yes pays five Pearls once, posts once and clears the notice, even from two devices', async () => {
    await aboard();
    const a2 = makePhone(server);
    a2.signIn(a.raft()?.id ?? '', a.me() ?? '');
    expect((await confirmYes(a.env)).kind).toBe('done');
    expect((await confirmYes(a2.env)).kind).toBe('done');
    expect([pairStateOf(raftOf(a)), pairStateOf(raftOf(b))]).toEqual(['paired', 'paired']);
    expect(pearls()).toBe(5);
    expect(a.raft()?.feed.map((f) => f.line)).toEqual(['We tied the Raft. Aboard The Kelp Knot: Ada and Bo.']);
    expect(a.raft()?.notices).toEqual([]);
    expect(journeyDoc(b.env)?.pairedAt).toBe(server.now);
  });
  it('a yes at sea is kept and made official later', async () => {
    await aboard();
    a.set({ offline: true });
    expect((await confirmYes(a.env)).kind).toBe('saved');
    expect(pairStateOf(raftOf(a))).toBe('awaiting-confirm');
    a.set({ offline: false });
    expect((await retryConfirm(a.env))?.kind).toBe('done');
    expect(pairStateOf(raftOf(b))).toBe('paired');
    expect(await retryConfirm(a.env)).toBeNull();
  });
  it('a kept yes for somebody who left is dropped', async () => {
    await aboard();
    a.set({ offline: true });
    await confirmYes(a.env);
    server.remove(raftOf(a).id, b.me() ?? '');
    a.set({ offline: false });
    expect(await retryConfirm(a.env)).toBeNull();
    expect(a.prefs.has(PREFS.confirmIntent)).toBe(false);
  });
});

describe('codes', () => {
  it('a code that washed out is replaced when it is needed', async () => {
    const old = await launch();
    server.advance(8 * 24 * HOUR);
    const res = await liveCode(a.env);
    expect(res.ok && res.value.code !== old).toBe(true);
  });
  it('sharing puts the code and the link in one message and counts', async () => {
    const code = await launch();
    expect(await shareInvite(a.env, code)).toBe('shared');
    expect(a.shared[0]).toMatchObject({ url: `https://otterhalf.example/join?c=${code}` });
    expect(a.shared[0].text).toContain(`${code.slice(0, 3)}-${code.slice(3)}`);
    a.set({ share: 'dismissed' });
    expect(await shareInvite(a.env, code)).toBe('dismissed');
    a.set({ share: 'unavailable' });
    expect(await shareInvite(a.env, code)).toBe('copied');
    expect(a.clipboard.text).toContain(`/join?c=${code}`);
    expect(myDoc(a.env, a.me() ?? '').inviteShares).toBe(2);
  });
  it('a kept code is forgotten after seven days', () => {
    savePendingCode(b.env, 'K7M4QX');
    server.advance(7 * 24 * HOUR);
    expect(readPendingCode(b.env)).toBe('K7M4QX');
    server.advance(1);
    expect(readPendingCode(b.env)).toBeUndefined();
    expect(RESEND_AFTER_MS).toBe(72 * HOUR);
  });
});

describe.each(['member', 'restart'] as const)('not my person (removal: %s)', (removal) => {
  beforeEach(() => setup({ removal }));
  it('leaves a solo Raft with a whole basket and a fresh code, and the joiner ashore', async () => {
    const code = await launch();
    await saveDraft(a.env, 'note', 'For you');
    await tuck(a.env, 'note');
    await saveDraft(a.env, 'answer', { questionId: 'fq-snack', text: 'Figs' });
    await tuck(a.env, 'answer');
    await saveDraft(a.env, 'gift', 'gift.tin-kettle');
    expect((await join(code)).ok).toBe(true);
    await openBasket(b.env);
    await answerFirst(b.env, 'Crisps');
    expect((await declinePartner(a.env)).ok).toBe(true);

    expect(pairStateOf(raftOf(a))).toBe('solo-float');
    expect(raftOf(a)).toMatchObject({ name: 'The Kelp Knot', launched: true });
    const docs = readBasket(a.env, a.me() ?? '');
    expect(basketOf(docs)).toMatchObject({ note: { text: 'For you', state: 'tucked' }, answer: { text: 'Figs', state: 'tucked' }, gift: { state: 'draft' }, tuckedCount: 2 });
    expect(stillWrapped(docs)).toBe(true);
    expect(basketOf(docs).openedAt).toBeUndefined();
    expect(journeyDoc(a.env)?.firstQuestionId).toBe('fq-snack');
    expect(a.env.docs.use).toBeTypeOf('function');
    expect(a.raft()?.docs.get(COLL.firstq)?.size).toBe(1);
    const fresh = a.raft()?.code?.code;
    expect(fresh).toBeTruthy();
    expect(fresh).not.toBe(code);
    expect(b.me()).toBeNull();
    expect(b.prefs.has(PREFS.unconfirmed)).toBe(true);
    expect((await joinRaft(b.env, { code: fresh ?? '', me: BO, attemptId: 'second' })).ok).toBe(true);
    expect(pairStateOf(raftOf(b))).toBe('awaiting-confirm');
  });
  it('is refused after a yes and at sea', async () => {
    await aboard();
    a.set({ offline: true });
    expect(await declinePartner(a.env)).toEqual({ ok: false, reason: 'offline' });
    a.set({ offline: false });
    await confirmYes(a.env);
    expect(await declinePartner(a.env)).toEqual({ ok: false, reason: 'already-confirmed' });
    expect(a.raft()?.members).toHaveLength(2);
  });
});

describe('starting over, cut short', () => {
  beforeEach(() => setup({ removal: 'restart' }));
  const packed = async () => {
    await launch();
    await saveDraft(a.env, 'answer', { questionId: 'fq-snack', text: 'Figs' });
    await tuck(a.env, 'answer');
    makePlan(a.env);
  };
  it('goes on from the plan when the old Raft is already gone', async () => {
    await packed();
    server.dissolve(raftOf(a).id);
    expect(a.raft()).toBeNull();
    a.set({ offline: true });
    expect(await continueRestart(a.env)).toBe(false);
    expect(restartPlan(a.env)).not.toBeNull();
    a.set({ offline: false });
    expect(await continueRestart(a.env)).toBe(true);
    expect(raftOf(a)).toMatchObject({ name: 'The Kelp Knot', launched: true });
    expect(answerDoc(a.env, a.me() ?? '')).toMatchObject({ text: 'Figs', memberId: a.me() });
    expect(a.raft()?.code?.code).toBeTruthy();
    expect(restartPlan(a.env)).toBeNull();
    expect(await continueRestart(a.env)).toBe(false);
  });
  it('drops the plan when nothing had happened yet', async () => {
    await packed();
    const before = raftOf(a).id;
    expect(await continueRestart(a.env)).toBe(false);
    expect(raftOf(a).id).toBe(before);
    expect(restartPlan(a.env)).toBeNull();
  });
});

describe('switching Rafts', () => {
  const draft = (code: string): WelcomeDraft => ({ id: 'd', step: 'join', name: 'Bo', color: BO.color, otter: BO.otter, joining: { code, peek: null, switching: true }, touchedAt: 0 });
  it('leaves the solo Raft and joins the other', async () => {
    const code = await launch();
    await launchRaft(b.env, { raftName: 'Low Tide Club', me: BO });
    expect(server.rafts.size).toBe(2);
    expect((await switchRaft(b.env, draft(code))).ok).toBe(true);
    expect(server.rafts.size).toBe(1);
    expect(raftOf(b).name).toBe('The Kelp Knot');
  });
  it('at sea nothing is left behind', async () => {
    const code = await launch();
    await launchRaft(b.env, { raftName: 'Low Tide Club', me: BO });
    b.set({ offline: true });
    expect(await switchRaft(b.env, draft(code))).toEqual({ ok: false, reason: 'offline' });
    expect(raftOf(b).name).toBe('Low Tide Club');
  });
});

describe('basket', () => {
  it('drafts stay private, tucked things are shared', async () => {
    const code = await launch();
    await saveDraft(a.env, 'note', 'secret for now');
    await join(code);
    expect(b.env.docs.get(COLL.basket, draftId('note'))).toBeUndefined();
    expect(a.env.docs.get(COLL.basket, draftId('note'))?.private).toBe(true);
  });
  it('tuck, change in place, take out', async () => {
    await launch();
    const mine = () => basketOf(readBasket(a.env, a.me() ?? ''));
    expect(await tuck(a.env, 'note')).toEqual({ ok: false, reason: 'empty' });
    await saveDraft(a.env, 'note', 'one');
    expect(await tuck(a.env, 'note')).toEqual({ ok: true });
    expect(await saveDraft(a.env, 'note', 'two')).toBe(true);
    expect(mine()).toMatchObject({ note: { text: 'two', state: 'tucked' }, tuckedCount: 1 });
    expect(await untuck(a.env, 'note')).toBe(true);
    expect(mine()).toMatchObject({ note: { text: 'two', state: 'draft' }, tuckedCount: 0 });
    await saveDraft(a.env, 'note', '');
    expect(mine()).toEqual({ tuckedCount: 0 });
  });
  it('after opening, everything is read-only', async () => {
    const code = await launch();
    await saveDraft(a.env, 'note', 'one');
    await tuck(a.env, 'note');
    await saveDraft(a.env, 'gift', 'gift.star-blanket');
    await join(code);
    const items: string[] = [];
    await openBasket(b.env, async (ref) => void items.push(ref));
    expect(await saveDraft(a.env, 'note', 'late edit')).toBe(false);
    expect(await untuck(a.env, 'note')).toBe(false);
    expect(await tuck(a.env, 'gift')).toEqual({ ok: false, reason: 'opened' });
    expect(basketOf(readBasket(b.env, a.me() ?? '')).note?.text).toBe('one');
    expect(items).toEqual([]);
  });
  it('an edit that crosses the opening loses, and an opening never eats an edit', async () => {
    const code = await launch();
    await saveDraft(a.env, 'note', 'first');
    await tuck(a.env, 'note');
    await join(code);
    server.onNextCas = () => void openBasket(b.env);
    expect(await saveDraft(a.env, 'note', 'second')).toBe(false);
    expect(basketOf(readBasket(a.env, a.me() ?? ''))).toMatchObject({ note: { text: 'first' }, openedAt: server.now });
  });
  it('taking something out again loses to an opening in the same instant, and leaves it for the receiver', async () => {
    const code = await launch();
    await saveDraft(a.env, 'note', 'first');
    await tuck(a.env, 'note');
    await join(code);
    server.onNextCas = () => void openBasket(b.env);
    expect(await untuck(a.env, 'note')).toBe(false);
    expect(basketOf(readBasket(b.env, a.me() ?? ''))).toMatchObject({ note: { text: 'first' }, openedAt: server.now });
  });
  it('at sea nothing comes out of the basket, and an opening waits in the queue', async () => {
    const code = await launch();
    await saveDraft(a.env, 'note', 'first');
    await tuck(a.env, 'note');
    await join(code);
    a.set({ offline: true });
    await expect(untuck(a.env, 'note')).rejects.toThrow();
    expect(basketOf(readBasket(a.env, a.me() ?? ''))).toMatchObject({ note: { text: 'first', state: 'tucked' } });
    b.set({ offline: true });
    await openBasket(b.env);
    b.set({ offline: false });
    a.set({ offline: false });
    expect(basketOf(readBasket(a.env, a.me() ?? '')).openedAt).toBe(server.now);
  });
  it('a late basket is handed over with one sealed notice and gives its item on opening', async () => {
    await aboard();
    await openBasket(b.env);
    await saveDraft(a.env, 'gift', { giftId: 'gift.star-blanket', tag: 'cold feet' });
    await saveDraft(a.env, 'note', 'late but here');
    expect(await handOver(a.env)).toBe(2);
    expect(a.raft()?.notices.filter((n) => n.kind === 'gift.arrived')).toMatchObject([{ to: b.me(), sealed: true, title: 'A basket from Ada', count: 1 }]);
    const items: string[] = [];
    await openBasket(b.env, async (ref, to) => void items.push(`${ref}>${to}`));
    expect(items).toEqual([`gift.star-blanket>${b.me()}`]);
    expect(a.raft()?.notices.filter((n) => n.kind === 'gift.arrived')).toEqual([]);
  });
  it('opens at sea', async () => {
    const code = await launch();
    await saveDraft(a.env, 'note', 'one');
    await tuck(a.env, 'note');
    await join(code);
    b.set({ offline: true });
    await openBasket(b.env);
    expect(basketOf(readBasket(b.env, a.me() ?? '')).openedAt).toBeDefined();
    b.set({ offline: false });
    expect(basketOf(readBasket(a.env, a.me() ?? '')).openedAt).toBeDefined();
  });
});

describe('first question', () => {
  it('a race has one winner on both phones', async () => {
    await aboard();
    server.onNextCas = () => void chooseQuestion(b.env, 'fq-flag');
    expect((await chooseQuestion(a.env, 'fq-snack')).id).toBe('fq-flag');
    expect((await chooseQuestion(b.env, 'fq-smell')).id).toBe('fq-flag');
  });
  it('first answer, second answer: rewards, one Pearl, notices and one feed line', async () => {
    await aboard();
    await chooseQuestion(b.env, 'fq-snack');
    expect(await answerFirst(b.env, '  Crisps ')).toMatchObject({ shells: 10, pearls: 0 });
    expect(a.raft()?.notices.filter((n) => n.tag === 'meta-onboarding:firstq')).toMatchObject([{ to: a.me(), title: 'Bo left you a first answer' }]);
    expect(await answerFirst(a.env, 'Figs')).toMatchObject({ shells: 10, pearls: 1 });
    expect(a.raft()?.notices.filter((n) => n.kind.startsWith('question.'))).toMatchObject([{ to: b.me(), kind: 'question.reveal' }]);
    expect(a.raft()?.feed.map((f) => f.line)).toContain('We opened our first question.');
    expect(await answerFirst(b.env, 'changed my mind')).toMatchObject({ shells: 0 });
    expect(server.row(raftOf(a).id, COLL.firstq, b.me() ?? '')?.data).toMatchObject({ text: 'Crisps' });
  });
  it('is sealed by the server: they can see that it is there, not what it says', async () => {
    const code = await launch();
    await saveDraft(a.env, 'answer', { questionId: 'fq-snack', text: 'Figs' });
    await tuck(a.env, 'answer');
    await join(code);
    expect(b.env.docs.get(COLL.firstq, a.me() ?? '')).toMatchObject({ locked: true, data: null });
    expect(basketOf(readBasket(b.env, a.me() ?? '')).answer).toMatchObject({ text: '', state: 'tucked' });
    expect(await saveDraft(a.env, 'answer', { questionId: 'fq-snack', text: 'Ripe figs' })).toBe(true);
    expect(await answerFirst(b.env, 'Crisps')).toMatchObject({ pearls: 1 });
    expect(answerDoc(b.env, a.me() ?? '')).toMatchObject({ text: 'Ripe figs' });
    expect(await saveDraft(a.env, 'answer', { questionId: 'fq-snack', text: 'Too late' })).toBe(false);
  });
  it('can be changed while it is the only one, without paying twice', async () => {
    await aboard();
    await chooseQuestion(b.env, 'fq-snack');
    await answerFirst(b.env, 'Crisps');
    expect(await answerFirst(b.env, 'Crisps, salted')).toMatchObject({ shells: 0 });
    expect(grants('ritual.question')).toHaveLength(1);
    expect(server.row(raftOf(a).id, COLL.firstq, b.me() ?? '')?.data).toMatchObject({ text: 'Crisps, salted' });
  });
  it('refuses an empty answer or a missing question', async () => {
    await aboard();
    expect(await answerFirst(b.env, 'no question yet')).toMatchObject({ shells: 0 });
    await chooseQuestion(b.env, 'fq-snack');
    await answerFirst(b.env, '   ');
    expect(a.raft()?.docs.get(COLL.firstq)?.size ?? 0).toBe(0);
  });
});

describe('both at the same moment', () => {
  const both = async (job: (p: Phone) => Promise<unknown>) => {
    for (const p of [a, b]) p.set({ offline: true });
    for (const p of [a, b]) await job(p);
    for (const p of [a, b]) p.set({ offline: false });
  };
  const settleBoth = async () => { for (const p of [a, b, a, b]) await settle(p.env); };

  it('two first answers: nobody is left waiting, one feed line, one Pearl', async () => {
    await aboard();
    await confirmYes(a.env);
    await chooseQuestion(a.env, 'fq-snack');
    await both((p) => answerFirst(p.env, 'Figs'));
    expect(a.raft()?.notices.filter((n) => n.kind === 'question.left')).toHaveLength(2);
    await settleBoth();
    expect(a.raft()?.notices.filter((n) => n.kind.startsWith('question.'))).toEqual([]);
    expect(a.raft()?.feed.filter((f) => f.kind === 'question.first')).toHaveLength(1);
    expect(grants('pair.question')).toHaveLength(1);
    expect(grants('ritual.question')).toHaveLength(2);
  });
  it('the same crate: counted once, told once', async () => {
    await aboard();
    await both((p) => openCrate(p.env, 'plans'));
    expect(a.raft()?.stats['crates-both']).toBeUndefined();
    await settleBoth();
    expect(a.raft()?.stats['crates-both']).toBe(1);
    expect(a.raft()?.feed.map((f) => f.sourceId)).toEqual(['crate:plans']);
  });
  it('all seven crates count to seven', async () => {
    await aboard();
    await openCrate(a.env, 'pearls');
    await openCrate(b.env, 'pearls');
    await both((p) => openAllCrates(p.env));
    await Promise.all([settle(a.env), settle(b.env)]);
    await settleBoth();
    expect(a.raft()?.stats['crates-both']).toBe(7);
    expect(a.raft()?.feed.filter((f) => f.kind === 'crate.opened')).toHaveLength(7);
  });
});

describe('what did not go through is asked for again', () => {
  const failing = async (p: Phone, job: () => Promise<unknown>) => {
    const { grant } = p.env.money;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    p.env.money.grant = () => Promise.reject(new Error('no luck'));
    await job();
    p.env.money.grant = grant;
    warn.mockRestore();
  };
  const all: PlankFacts = { standalone: true, hasOtter: true, push: 'subscribed', nudgesAnswered: false, touched: true, keyAvailable: true, keySaved: true };

  it('the first answer', async () => {
    await aboard();
    await chooseQuestion(b.env, 'fq-snack');
    await failing(b, () => answerFirst(b.env, 'Crisps'));
    expect(grants('ritual.question')).toHaveLength(0);
    await settle(b.env);
    await settle(b.env);
    expect(grants('ritual.question')).toMatchObject([{ memberId: b.me() }]);
    expect(myDoc(b.env, b.me() ?? '').answered).toBe(true);
  });
  it('the first hello, the charm and the finished Raft', async () => {
    await aboard();
    await latchPlanks(b.env, all);
    await failing(a, () => latchPlanks(a.env, all, () => Promise.reject(new Error('no shelf yet'))));
    expect([grants('milestone.first-touch'), grants('milestone.raft-built')]).toMatchObject([[{ memberId: b.me() }], []]);
    const items: string[] = [];
    for (let i = 0; i < 2; i++) await latchPlanks(a.env, all, async (ref) => void items.push(ref));
    expect(items).toEqual(['meta.charm.raft-key']);
    expect(grants('milestone.raft-built').filter((g) => g.memberId === a.me())).toHaveLength(1);
  });
  it('the otter', async () => {
    await failing(a, launch);
    expect(grants('milestone.otter-made')).toHaveLength(0);
    await settle(a.env);
    expect(grants('milestone.otter-made')).toHaveLength(1);
  });
  it('a gift opened before there was a place for it is given once there is', async () => {
    const code = await launch();
    await saveDraft(a.env, 'gift', { giftId: 'gift.star-blanket' });
    await tuck(a.env, 'gift');
    await join(code);
    const items: string[] = [];
    const grantItem = async (ref: string, to: string) => void items.push(`${ref}>${to}`);
    await settle(b.env, grantItem);
    expect(items).toEqual([]); // still wrapped
    await openBasket(b.env);
    await settle(b.env);
    await settle(b.env, grantItem);
    await settle(b.env, grantItem);
    await settle(a.env, grantItem);
    expect(items).toEqual([`gift.star-blanket>${b.me()}`]);
  });
});

describe('the feed line about pairing', () => {
  it.each(['The Kelp Knot', 'HMS Snuggles', 'OUR RAFT', 'LOVE BOAT', 'HMS SNUGGLES', 'Good Ship Hooray!!', 'Last Chance Saloon', 'Husband and Wife', 'Mr and Mrs Otter', 'W'.repeat(24)])('is said for %s', (raft) => {
    const line = pairedLine(raft, 'Ada', 'Bo');
    expect(lintCopy({ 'feed.line': line }, { names: ['Ada', 'Bo'], quoted: [raft] })).toEqual([]); // as the feed reads it
    expect(Array.from(line).length).toBeLessThanOrEqual(90);
  });
  it('keeps the name whenever it can', () => {
    expect(pairedLine('The Kelp Knot', 'Ada', 'Bo')).toBe('We tied the Raft. Aboard The Kelp Knot: Ada and Bo.');
    expect(pairedLine('OUR RAFT', 'Ada', 'Bo')).toContain('OUR RAFT');
    expect(Array.from(pairedLine('W'.repeat(24), 'A'.repeat(20), 'B'.repeat(20))).length).toBeLessThanOrEqual(90);
  });
});

describe('crates and planks', () => {
  it('a pair pays one Pearl, once, whoever is second and whenever', async () => {
    await aboard();
    expect(await openCrate(a.env, 'pearls')).toMatchObject({ pearls: 0 });
    server.advance(3 * 24 * HOUR);
    expect(await openCrate(b.env, 'pearls')).toMatchObject({ pearls: 1 });
    expect(await openCrate(b.env, 'pearls')).toMatchObject({ pearls: 0 });
    expect(grants('pair.crate')).toHaveLength(1);
    expect(a.raft()?.stats['crates-both']).toBe(1);
    expect(a.raft()?.feed.map((f) => f.line)).toEqual(['We unpacked the Pearls crate.']);
  });
  it('only the spotlight crate uses up the day', async () => {
    await aboard();
    server.advance(24 * HOUR);
    const id = a.me() ?? '';
    await openCrate(a.env, 'heroes');
    expect(myDoc(a.env, id).lastSpotlightDay).toBeUndefined();
    await openCrate(a.env, 'question');
    expect(myDoc(a.env, id).lastSpotlightDay).toBe(a.env.days.today());
  });
  it('opening the lot adds the Pearls up', async () => {
    await aboard();
    await openAllCrates(a.env);
    expect(await openAllCrates(b.env)).toMatchObject({ pearls: 7 });
    const crates = deriveCrates({ journeyDay: 0, today: 'x', me: a.me() ?? '', opened: openersOf(a.env, raftOf(a)), features: new Set() });
    expect(crates.every((c) => c.paired)).toBe(true);
    expect(myDoc(a.env, a.me() ?? '').allOpenDay).toBe(a.env.days.today());
  });
  it('the last plank builds the Raft: one feed line, one reward each', async () => {
    await aboard();
    const all: PlankFacts = { standalone: true, hasOtter: true, push: 'subscribed', nudgesAnswered: false, touched: true, keyAvailable: true, keySaved: true };
    const items: string[] = [];
    await latchPlanks(a.env, all, async (ref) => void items.push(ref));
    expect(journeyDoc(a.env)?.raftBuiltAt).toBeUndefined();
    await latchPlanks(b.env, all);
    await latchPlanks(a.env, all);
    await latchPlanks(b.env, all);
    expect(journeyDoc(a.env)?.raftBuiltAt).toBe(server.now);
    expect(grants('milestone.raft-built').map((g) => g.memberId).sort()).toEqual([a.me(), b.me()].sort());
    expect(grants('milestone.first-touch')).toHaveLength(1);
    expect(a.raft()?.feed.map((f) => f.kind).sort()).toEqual(['raft.built', 'raft.charms']);
    expect(items).toEqual(['meta.charm.raft-key']);
    expect((planksDoc(b.env, a.me() ?? '') as PlanksDoc).charm).toBe(true);
  });
});

describe('the first evening (acceptance 20, without a browser)', () => {
  it('ends with matching Rafts on both phones', async () => {
    const code = await launch();
    await saveDraft(a.env, 'note', 'You made it.');
    await tuck(a.env, 'note');
    await saveDraft(a.env, 'answer', { questionId: 'fq-snack', text: 'Figs' });
    await tuck(a.env, 'answer');
    await shareInvite(a.env, code);
    a.set({ offline: true });

    // The other phone, while the first is in a pocket without signal.
    expect(await b.env.identity.peekCode(code)).toMatchObject({ ok: true, value: { raftName: 'The Kelp Knot' } });
    expect((await join(code)).ok).toBe(true);
    await openBasket(b.env);
    expect(await answerFirst(b.env, 'Crisps')).toMatchObject({ shells: 10, pearls: 1 });
    expect(b.raft()?.feed.map((f) => f.line)).toEqual(['We opened our first question.']);

    a.set({ offline: false });
    expect(askMe(raftOf(a))).toBe(true);
    expect((await confirmYes(a.env)).kind).toBe('done');
    expect(pearls()).toBe(6); // 5 for pairing, 1 for the question; the Paw Hold and the both-in day are meta-rhythm's
    expect(grants('ritual.question')).toHaveLength(2);
    expect(a.raft()?.feed).toHaveLength(2);
    expect(raftOf(a).members.map((m) => m.name)).toEqual(raftOf(b).members.map((m) => m.name));
  });
});
