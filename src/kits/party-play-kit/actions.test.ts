import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COLL, NOTIFY_PREFS } from './config';
import { decodeEntry } from './entry-codec';
import { finishPlayOn, rewardDeckCompleteOn } from './finish';
import { planHousekeeping, runHousekeeping } from './housekeeping';
import type { Snapshot } from './housekeeping';
import { partyLink } from './launch';
import { budgetDecision, notifyPartner, sendNotice, setInstalled } from './notices';
import { setPorts } from './ports';
import { idle, mountRuntime } from './runtime';
import type { Runtime } from './runtime';
import { sealOn } from './sealed';
import { createSessionOn } from './sessions';
import { addStoryOn, giveStampOn, heartKeepsakeOn, markToldOn, removeStampOn, saveKeepsakeOn } from './shelf';
import { FakeRaft } from './testing/fakeRaft';
import type { FinishDoc, FinishInput, HandoffResult, NewKeepsake, NewSession, PartySession, StampDoc, StatsDoc } from './types';

let raft: FakeRaft;
let A: Runtime;
let B: Runtime;
beforeEach(() => {
  raft = new FakeRaft();
  A = raft.a.runtime();
  B = raft.b.runtime();
  setInstalled([]);
});
const settle = async (): Promise<void> => { await raft.settle(); await idle(); await raft.settle(); };
const input = (over: Partial<FinishInput<unknown>> = {}): FinishInput<unknown> => ({
  tier: 'standard', outcome: { kind: 'shared' }, participants: ['aa', 'bb'], ...over,
});
const stats = (id: string) => A.ports.docs.get<StatsDoc>(COLL.stats, id)?.data;
const game = { id: 'match1', moduleId: 'party-trivia' };
const make = (rt: Runtime, over: Partial<NewSession<unknown, unknown>> = {}): Promise<PartySession> => createSessionOn(rt, {
  moduleId: 'party-rather', mode: 'classic', pace: 'async', reveal: 'per-step', config: {}, steps: ['x'], ...over,
});
const keep: NewKeepsake = { moduleId: 'party-doodle', kind: 'doodle', title: 'Crab at noon', by: ['aa', 'bb'], preview: { text: 'crab' }, link: '/f/party-doodle/r/1' };

describe('finishPlay', () => {
  it('pays, records and posts once for a match (acceptance 11)', async () => {
    const coop = input({ outcome: { kind: 'coop', stars: 3, best: true }, stats: { rounds: 2, discoveries: 1 }, bests: { top: 9 }, mode: 'climb' });
    const [first, twice] = await Promise.all([finishPlayOn(A, game, coop), finishPlayOn(A, game, coop)]);
    expect(first).toEqual({ shells: 4, bondXp: 2, pearls: 2, capped: false });
    expect(twice).toBe(first);
    await settle();
    expect(await finishPlayOn(B, game, coop)).toEqual(first);
    await settle();
    expect(await finishPlayOn(A, game, coop)).toEqual(first);
    await settle();
    expect([...raft.grants.keys()].sort()).toEqual(['party:coop:2026-06-10', 'party:match1:aa', 'party:match1:bb', 'party:pair:2026-06-10']);
    expect(raft.grants.get('party:match1:aa')).toMatchObject({ feature: 'party-trivia', reason: 'Trivia Tides' });
    expect([...raft.grants.values()].map((g) => g.reason).sort()).toEqual(['Brilliant teamwork', 'First game together today', 'Trivia Tides', 'Trivia Tides']);
    expect(raft.plays).toHaveLength(2);
    expect(raft.plays[0]!.rec).toMatchObject({ result: 'done', score: 3, vs: 'partner', mode: 'climb' });
    expect(stats('party-trivia')).toEqual({ n: { aa: { rounds: 2, discoveries: 1 }, bb: { rounds: 2, discoveries: 1 } }, b: { aa: { top: 9 }, bb: { top: 9 } } });
    expect(stats('_party')!.n).toEqual({ aa: { sessions: 1, discoveries: 1 }, bb: { sessions: 1, discoveries: 1 } });
    expect([...raft.feed.values()].map((p) => [p.text, p.together])).toEqual([['three-starred Trivia Tides', true], ['tried Trivia Tides for the first time', true]]);
    await finishPlayOn(A, { ...game, id: 'match2' }, coop);
    expect([...raft.grants.keys()].filter((k) => k.startsWith('party:coop'))).toHaveLength(1);
  });

  it.each([
    [{ kind: 'versus', winner: 'aa' }, 2, { result: 'win', vs: 'partner' }],
    [{ kind: 'versus', winner: 'bb' }, 2, { result: 'loss', vs: 'partner' }],
    [{ kind: 'versus', winner: 'draw' }, 2, { result: 'draw', vs: 'partner' }],
    [{ kind: 'versus', winner: 'house' }, 1, { result: 'loss', vs: 'ai' }],
    [{ kind: 'shared' }, 1, { result: 'done', vs: 'solo' }],
  ] as const)('maps %o for %i players', async (outcome, n, want) => {
    await finishPlayOn(A, game, input({ outcome, participants: ['aa', 'bb'].slice(0, n) }));
    expect(raft.plays[0]!.rec).toMatchObject(want);
  });

  it('uses the first finisher\'s day for the Pearl, on both phones', async () => {
    await finishPlayOn(A, game, input());
    raft.days(1);
    await settle();
    expect((await finishPlayOn(B, game, input())).pearls).toBe(1);
    expect([...raft.grants.keys()].filter((k) => k.includes('pair'))).toEqual(['party:pair:2026-06-10']);
  });

  it('survives a crash after paying and one after the receipt', async () => {
    const merge = A.ports.docs.merge;
    A.ports.docs.merge = () => Promise.reject(new Error('the app was closed'));
    await expect(finishPlayOn(A, game, input())).rejects.toThrow('closed');
    A.ports.docs.merge = merge;
    expect(await finishPlayOn(A, game, input())).toMatchObject({ shells: 4, bondXp: 2, capped: false });
    expect([...raft.grants.values()].filter((g) => g.shells)).toHaveLength(1);

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const batch = A.ports.docs.batch;
    A.ports.docs.batch = () => Promise.reject(new Error('the app was closed'));
    const other = { ...game, id: 'match2' };
    expect((await finishPlayOn(A, other, input({ stats: { rounds: 1 } }))).shells).toBe(4);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    A.ports.docs.batch = batch;
    await finishPlayOn(A, other, input({ stats: { rounds: 1 } }));
    expect(stats('party-trivia')?.n?.aa?.rounds).toBeUndefined();
    expect(raft.plays).toHaveLength(2);
  });

  it('does not name the game of a quiet round next to its reward', async () => {
    await finishPlayOn(A, { ...game, quiet: true }, input());
    expect(raft.grants.get('party:match1:aa')!.reason).toBe('A round on the Sandbar');
    await finishPlayOn(A, { id: 'match2', moduleId: 'party-unlisted' }, input());
    expect(raft.grants.get('party:match2:aa')!.reason).toBe('A round on the Sandbar');
  });

  it('shows what the platform cap really paid', async () => {
    raft.shellCap = 1;
    expect(await finishPlayOn(A, game, input())).toMatchObject({ shells: 1, bondXp: 2, capped: true });
  });

  it('pays nothing for tier none, but remembers the session', async () => {
    const s = await make(A);
    expect(await finishPlayOn(A, s, input({ tier: 'none', participants: ['aa'] }))).toMatchObject({ shells: 0, pearls: 0 });
    await settle();
    expect(raft.grants.size).toBe(0);
    expect(A.ports.docs.get<{ finishedAt?: number }>(COLL.sessions, s.id)!.data.finishedAt).toBe(raft.time);
  });

  it.each([
    [{ participants: [] }, 'invalid'], [{ participants: ['aa', 'aa'] }, 'invalid'], [{ participants: ['zz'] }, 'invalid'], [{ tier: 'huge' as never }, 'invalid'],
    [{ summaryLine: 'x'.repeat(81) }, 'invalid'], [{ feed: { text: 'x'.repeat(101) } }, 'invalid'], [{ feed: { text: 'kept the streak' } }, 'copy'],
    [{ stats: { 'Bad key': 1 } }, 'invalid'], [{ bests: { top: Infinity } }, 'invalid'], [{ summary: 'x'.repeat(4001) }, 'invalid'],
    [{ keepsake: { ...keep, title: '' } }, 'invalid'],
  ])('refuses %o before paying anything', async (over, code) => {
    await expect(finishPlayOn(A, game, input(over))).rejects.toMatchObject({ code });
    expect(raft.grants.size + raft.rows.size + raft.feed.size).toBe(0);
  });

  it('refuses a two-player finish with nothing revealed', async () => {
    const s = await make(A);
    await sealOn(A, s.id, 0, 'a');
    await expect(finishPlayOn(A, s, input())).rejects.toMatchObject({ code: 'not-ready' });
    raft.days(31);
    await expect(finishPlayOn(A, s, input({ participants: ['aa'] }))).rejects.toMatchObject({ code: 'not-ready' });
  });

  it('keeps one keepsake, whoever finishes', async () => {
    for (const rt of [A, B]) { await finishPlayOn(rt, game, input({ keepsake: keep, feed: null })); await settle(); }
    expect(A.ports.docs.list(COLL.keepsakes).map((d) => d.id)).toEqual(['k.match1']);
    expect(stats('_party')!.n!.aa!.keepsakes).toBe(1);
    expect([...raft.feed.values()].map((p) => p.text)).toEqual(['tried Trivia Tides for the first time', 'added "Crab at noon" to the shelf']);
  });

  it('counts and announces one keepsake once when both finish in the same instant', async () => {
    const both = input({ keepsake: keep, feed: null });
    await Promise.all([A, B].map((rt) => finishPlayOn(rt, game, both)));
    await settle();
    expect(A.ports.docs.list(COLL.keepsakes)).toHaveLength(1);
    const n = stats('_party')!.n!;
    expect((n.aa!.keepsakes ?? 0) + (n.bb!.keepsakes ?? 0)).toBe(1);
  });

  it('does not bring back a keepsake that was taken off the shelf', async () => {
    await finishPlayOn(A, game, input({ keepsake: keep }));
    await settle();
    await A.ports.docs.del(COLL.keepsakes, 'k.match1');
    await settle();
    await finishPlayOn(B, game, input({ keepsake: keep }));
    await settle();
    expect(B.ports.docs.list(COLL.keepsakes)).toEqual([]);
  });

  it('keeps the keepsake only the second phone brings', async () => {
    await finishPlayOn(A, game, input());
    await settle();
    await finishPlayOn(B, game, input({ keepsake: keep }));
    await settle();
    expect(A.ports.docs.list(COLL.keepsakes)).toHaveLength(1);
  });

  it('does not say "for the first time" twice, now or in three months', async () => {
    await finishPlayOn(A, game, input({ feed: { text: 'played Trivia Tides for the first time' } }));
    raft.feed.clear();
    raft.days(90);
    await finishPlayOn(A, { ...game, id: 'later' }, input({ feed: null }));
    expect(raft.feed.size).toBe(0);
  });

  it('hands the result back to Moonpath on both phones (acceptance 16)', async () => {
    const launch = { playlistId: 'n1', stepIndex: 3, returnTo: '/f/party-date-night/n/n1' };
    const s = await make(A, { id: 'ho.n1.3', launch, pace: 'live' });
    for (const rt of [A, B]) { await sealOn(rt, s.id, 0, 'x'); await settle(); }
    const r = await finishPlayOn(A, { id: s.id, moduleId: s.moduleId }, input({ summaryLine: 'Matched on 1 of 1' }));
    expect(r.returnTo).toBe(launch.returnTo);
    await settle();
    for (const rt of [A, B]) {
      expect(rt.ports.docs.get<HandoffResult>(COLL.handoffs, 'n1.3')!.data).toEqual({ moduleId: 'party-rather', summaryLine: 'Matched on 1 of 1', outcome: { kind: 'shared' }, at: raft.time });
    }
  });

  it('counts a finished deck once per tide, and pays and posts nothing (acceptance 21)', async () => {
    const deck = { moduleId: 'party-rather', deckId: 'dilemmas', cycle: 1, deckTitle: 'Dilemmas' };
    for (const rt of [A, B, A]) { await rewardDeckCompleteOn(rt, deck); await settle(); }
    await rewardDeckCompleteOn(A, { ...deck, cycle: 2 });
    expect(raft.grants.size).toBe(0);
    expect(raft.feed.size).toBe(0);
    expect(stats('_party')!.n!.aa!.decksCompleted).toBe(2);
  });
});

describe('quiet (acceptance 12)', () => {
  it.each([true, false])('never names the game (Sandbar installed: %s)', async (sandbar) => {
    setInstalled(sandbar ? [{ id: 'party-sandbar', icon: 'S', status: 'ready' }] : []);
    const s = await make(A, { quiet: true });
    await sealOn(A, s.id, 0, 'secret');
    await settle();
    const id = sandbar ? 'party-sandbar' : 'party-rather';
    expect(raft.noticesSent).toEqual([{ to: 'bb', feature: id, link: `/f/${id}`, title: 'The Sandbar', body: 'Something is waiting on the Sandbar.', kind: 'gift', key: 'party:party-rather:bb' }]);
    await sealOn(B, s.id, 0, 'other');
    await settle();
    // Only the ids are passed here: the stored flag must still keep this out of the feed.
    const r = await finishPlayOn(A, { id: s.id, moduleId: s.moduleId }, input({ keepsake: keep, feed: { text: 'did a thing' }, stats: { rounds: 1 } }));
    expect(r).toMatchObject({ shells: 4, pearls: 1 });
    expect(raft.feed.size).toBe(0);
    expect(stats('party-rather')!.n!.aa).toEqual({ rounds: 1 });
    await giveStampOn(A, 'bb', 'sweetest', { moduleId: 'party-rather', label: 'secret', quiet: true });
    expect(A.ports.docs.list<StampDoc>(COLL.stamps)[0]!.data.label).toBe('an answer in Rather Otter');
  });
});

describe('notices (acceptance 13)', () => {
  const to = (moduleId: string) => ({ moduleId });
  it('decides purely', () => {
    const sent = (...ids: string[]) => ({ sent: Object.fromEntries(ids.map((id) => [id, { kind: 'turn', at: 1 }])) });
    expect(budgetDecision(undefined, 'party-a')).toBe('send');
    expect(budgetDecision(sent('party-a'), 'party-a')).toBe('drop');
    expect(budgetDecision(sent('party-a', 'party-b'), 'party-c')).toBe('send');
    expect(budgetDecision(sent('party-a', 'party-b', 'party-c'), 'party-d')).toBe('drop');
  });
  it('sends one per game and three a day, even all at once', async () => {
    const ids = ['party-rather', 'party-rather', 'party-fishy', 'party-emoji', 'party-yarn'];
    await Promise.all(ids.map((id) => sendNotice(A, to(id), 'turn', 'Your line')));
    expect(raft.noticesSent.map((n) => n.feature)).toEqual(['party-rather', 'party-fishy', 'party-emoji']);
    expect(B.ports.docs.list(COLL.outbox)).toEqual([]);
    raft.days(1);
    await sendNotice(A, to('party-rather'), 'turn', 'Your line');
    expect(raft.noticesSent).toHaveLength(4);
  });
  it('keeps the allowance when the platform itself held the notice back', async () => {
    const send = A.ports.notifyPartner;
    A.ports.notifyPartner = async () => null;
    await sendNotice(A, to('party-rather'), 'invite', 'Come and play');
    A.ports.notifyPartner = send;
    await sendNotice(A, to('party-rather'), 'waiting');
    expect(raft.noticesSent).toHaveLength(1);
  });
  it('stays silent live, muted, unpaired or while the partner is in the game', async () => {
    const live = await make(A, { pace: 'live' });
    await sealOn(A, live.id, 0, 1);
    const muted = await make(A, { autoNotify: false });
    await sealOn(A, muted.id, 0, 1);
    raft.b.goTo('/f/party-rather/s/1');
    const s = await make(A);
    await sealOn(A, s.id, 0, 1);
    await settle();
    expect(raft.noticesSent).toEqual([]);
    raft.b.goTo('/f/party-rather-more');
    raft.paired = false;
    await sendNotice(A, to('party-fishy'), 'waiting');
    expect(raft.noticesSent).toEqual([]);
    raft.paired = true;
    await sendNotice(A, to('party-rather'), 'waiting');
    expect(raft.noticesSent).toEqual([expect.objectContaining({ kind: 'gift', title: 'Something for you on the Sandbar', body: 'A bubble is waiting for you in Rather Otter.', link: '/f/party-rather' })]);
  });
  it('leaves out what the recipient switched off, and keeps the day\'s allowance', async () => {
    await B.ports.docs.set(NOTIFY_PREFS, 'bb', { waiting: false });
    await A.ports.docs.set(NOTIFY_PREFS, 'aa', { turn: false }); // the sender's own switches do not count
    await settle();
    await sendNotice(A, to('party-rather'), 'waiting');
    expect(raft.noticesSent).toEqual([]);
    await sendNotice(A, to('party-rather'), 'turn', 'Your line');
    expect(raft.noticesSent).toEqual([expect.objectContaining({ to: 'bb', title: 'Your go in Rather Otter' })]);
  });
  it('is vague for a recipient who asked for that', async () => {
    setInstalled([{ id: 'party-sandbar', icon: 'S', status: 'ready' }]);
    await B.ports.docs.set(NOTIFY_PREFS, 'bb', { vague: true });
    await settle();
    await sendNotice(A, to('party-rather'), 'invite', 'Emoji for emoji?');
    expect(raft.noticesSent).toEqual([expect.objectContaining({ feature: 'party-sandbar', title: 'The Sandbar', body: 'Something is waiting on the Sandbar.' })]);
  });
  it('says pop to the partner who sealed first', async () => {
    const s = await make(A);
    await sealOn(A, s.id, 0, 1);
    await settle();
    await sealOn(B, s.id, 0, 1);
    await settle();
    expect(raft.noticesSent.map((n) => [n.to, n.title, n.kind])).toEqual([['bb', 'Something for you on the Sandbar', 'gift'], ['aa', 'Pop!', 'info']]);
  });
  it('checks a game\'s own words, and needs a provider', async () => {
    const t = { id: 'x', moduleId: 'party-yarn' };
    await expect(notifyPartner(t, 'turn', 'Your line')).rejects.toMatchObject({ code: 'no-provider' });
    const off = mountRuntime(A);
    for (const bad of ['x'.repeat(101), 'Still waiting for you', '  ']) await expect(notifyPartner(t, 'turn', bad)).rejects.toMatchObject({ code: 'copy' });
    await notifyPartner(t, 'invite', 'Emoji for emoji? A trade is open.');
    off();
    expect(raft.noticesSent).toEqual([expect.objectContaining({ kind: 'nudge', title: 'An invitation from Sea Yarn', body: 'Emoji for emoji? A trade is open.' })]);
  });
});

describe('the shelf', () => {
  it('saves a keepsake once, announces one a day, and hearts it', async () => {
    const k = await saveKeepsakeOn(A, keep, { id: 'k1' });
    await settle();
    expect(await saveKeepsakeOn(B, { ...keep, title: 'Other' }, { id: 'k1' })).toEqual(k);
    await saveKeepsakeOn(B, keep);
    expect(raft.feed.size).toBe(1);
    await heartKeepsakeOn(A, 'k1', true);
    await settle();
    await heartKeepsakeOn(B, 'k1', true);
    await heartKeepsakeOn(B, 'k1', false);
    await settle();
    expect(A.ports.docs.get<{ hearts: unknown }>(COLL.keepsakes, 'k1')!.data.hearts).toEqual({ aa: true });
    await expect(heartKeepsakeOn(A, 'gone', true)).rejects.toMatchObject({ code: 'missing' });
  });
  it.each([
    { title: ' ' }, { title: 'x'.repeat(61) }, { preview: { text: 'x'.repeat(141) } }, { preview: { drawing: 'x'.repeat(2049) } },
    { preview: { glyph: 'x'.repeat(17) } }, { by: [] }, { by: ['zz'] }, { link: 'https://example.com' },
  ])('refuses a keepsake with %o', async (over) => {
    await expect(saveKeepsakeOn(A, { ...keep, ...over } as NewKeepsake)).rejects.toMatchObject({ code: 'invalid' });
  });
  it('saves offline too, and does not wipe a heart it had not heard of', async () => {
    raft.a.setOnline(false);
    await saveKeepsakeOn(B, keep, { id: 'k2' });
    await settle();
    await heartKeepsakeOn(B, 'k2', true);
    expect((await saveKeepsakeOn(A, keep, { id: 'k2' })).title).toBe(keep.title);
    raft.a.setOnline(true);
    await settle();
    expect(A.ports.docs.get<{ hearts: unknown }>(COLL.keepsakes, 'k2')!.data.hearts).toEqual({ bb: true });
  });
  it('queues stories, once each, up to fifty', async () => {
    const from = { moduleId: 'party-fishy' };
    await addStoryOn(A, `  ${'y'.repeat(130)}`, from);
    await addStoryOn(A, 'y'.repeat(120), from);
    const [story] = A.ports.docs.list<{ text: string; toldAt?: number }>(COLL.storyQueue);
    expect(story!.data.text).toHaveLength(120);
    expect(A.ports.docs.list(COLL.storyQueue)).toHaveLength(1);
    await expect(addStoryOn(A, '  ', from)).rejects.toMatchObject({ code: 'invalid' });
    for (let i = 1; i < 50; i++) await addStoryOn(A, `story ${i}`, from);
    await expect(addStoryOn(A, 'one more', from)).rejects.toMatchObject({ code: 'queue-full' });
    await markToldOn(A, story!.id);
    await addStoryOn(A, 'one more', from);
  });
  it('gives one stamp per round, never to yourself', async () => {
    const ctx = { moduleId: 'party-rather', label: 'z'.repeat(70), roundKey: 's1.0' };
    await expect(giveStampOn(A, 'aa', 'funniest', ctx)).rejects.toMatchObject({ code: 'invalid' });
    await giveStampOn(A, 'bb', 'funniest', ctx);
    await giveStampOn(A, 'bb', 'unhinged', ctx);
    const [stamp, ...rest] = A.ports.docs.list<StampDoc>(COLL.stamps);
    expect(rest).toEqual([]);
    expect(stamp).toMatchObject({ id: 's1.0.aa', data: { stamp: 'unhinged', from: 'aa', to: 'bb' } });
    expect(stamp!.data.label).toHaveLength(60);
    await removeStampOn(A, 's1.0');
    await removeStampOn(A, 's1.0');
    expect(A.ports.docs.list(COLL.stamps)).toEqual([]);
  });
});

describe('links', () => {
  it('builds lobby, quick-start and launch links', () => {
    setPorts(A.ports);
    try {
      const open = (l: string) => decodeEntry(l.split('/go/')[1]!);
      expect(partyLink('party-rather')).toBe('/f/party-rather');
      expect(partyLink('party-rather', { mode: undefined })).toBe('/f/party-rather');
      expect(open(partyLink('party-rather', { mode: 'dilemmas', rounds: 1 }))).toEqual({ mode: 'dilemmas', rounds: 1 });
      const launch = { playlistId: 'n1', stepIndex: 0, returnTo: '/f/party-date-night/n/n1' };
      expect(open(partyLink('party-rather', { ...launch, rounds: 3 }))!.launch).toEqual({ ...launch, rounds: 3 });
      const packs = Array.from({ length: 20 }, (_, i) => `${i}`.padEnd(40, 'p'));
      expect(open(partyLink('party-rather', { ...launch, filter: { packs } }))).toEqual({ launch });
    } finally {
      setPorts();
    }
  });
});

describe('housekeeping (acceptance 17)', () => {
  it('tidies old sessions and my own entries, and never a match receipt', async () => {
    const old = await make(A);
    for (const rt of [A, B]) { await sealOn(rt, old.id, 0, 1); await settle(); }
    await finishPlayOn(A, old, input());
    await finishPlayOn(A, game, input());
    const stale = await make(B);
    await sealOn(B, stale.id, 0, 1);
    await settle();
    raft.days(46);
    const fresh = await make(A);
    await sealOn(A, fresh.id, 0, 1);
    await settle();
    expect(await runHousekeeping(A)).toBeGreaterThan(0);
    await settle();
    expect(A.ports.docs.list(COLL.sessions).map((d) => d.id)).toEqual([fresh.id]);
    expect(A.ports.docs.list<FinishDoc>(COLL.finishes).map((d) => d.id)).toEqual(['match1']);
    expect(A.ports.docs.list(COLL.entries).map((d) => d.createdBy).sort()).toEqual(['aa', 'bb', 'bb']);
    await runHousekeeping(B);
    await settle();
    expect(B.ports.docs.list(COLL.entries).map((d) => d.id)).toEqual([`${fresh.id}.0.aa`]);
    expect(A.ports.docs.list(COLL.outbox)).toHaveLength(1);
    expect(await runHousekeeping(A)).toBe(0);
  });
  it('keeps a receipt as long as its session is listed, so reopening it pays nothing again', async () => {
    const s = await make(A);
    for (const rt of [A, B]) { await sealOn(rt, s.id, 0, 1); await settle(); }
    await finishPlayOn(A, s, input());
    raft.days(40);
    await finishPlayOn(B, s, input({ summary: { late: true } }));
    await settle();
    raft.days(6);
    await runHousekeeping(A);
    await settle();
    const grants = raft.grants.size;
    await finishPlayOn(A, s, input());
    await settle();
    expect(raft.grants.size).toBe(grants);
    expect(stats('_party')!.n!.aa!.sessions).toBe(1);
    raft.days(46);
    await runHousekeeping(A);
    await settle();
    expect([A.ports.docs.list(COLL.sessions), A.ports.docs.list(COLL.finishes)]).toEqual([[], []]);
  });
  it('drops an old receipt whose session is long gone, and never a young one', () => {
    const receipt = (id: string, ageDays: number, session?: true) => ({
      coll: COLL.finishes, id, data: { moduleId: 'm', day: 'd', at: -ageDays * 86_400_000, members: {}, ...(session ? { session } : {}) } as FinishDoc,
      rev: 1, createdAt: 0, createdBy: 'aa', updatedAt: 0, updatedBy: 'aa', private: false, locked: false, pending: false,
    });
    const snap: Snapshot = {
      sessions: [], entries: [], handoffs: [], storyQueue: [], outbox: [],
      finishes: [receipt('young', 44, true), receipt('old', 46, true), receipt('match', 400)],
    };
    expect(planHousekeeping(snap, 'aa', 0).map((op) => op.id)).toEqual(['old']);
  });
  it('leaves a recent entry alone when its session is not here (yet)', () => {
    const doc = <T,>(coll: string, id: string, data: T, ageDays: number, createdBy = 'aa') => ({
      coll, id, data, rev: 1, createdAt: -ageDays * 86_400_000, createdBy, updatedAt: -ageDays * 86_400_000, updatedBy: createdBy, private: false, locked: false, pending: false,
    });
    const snap: Snapshot = {
      sessions: [], finishes: [],
      entries: [doc(COLL.entries, 'gone.0.aa', {}, 3), doc(COLL.entries, 'gone.1.aa', {}, 50), doc(COLL.entries, 'gone.1.bb', {}, 50, 'bb')],
      handoffs: [doc(COLL.handoffs, 'n.0', { moduleId: 'x', summaryLine: '', outcome: { kind: 'shared' }, at: -15 * 86_400_000 }, 0)],
      storyQueue: [doc(COLL.storyQueue, 'told', { text: 't', moduleId: 'm', createdAt: 0, toldAt: -31 * 86_400_000 }, 0), doc(COLL.storyQueue, 'untold', { text: 't', moduleId: 'm', createdAt: 0 }, 400)],
      outbox: [doc(COLL.outbox, 'o1', { sent: {} }, 8), doc(COLL.outbox, 'o2', { sent: {} }, 6)],
    };
    expect(planHousekeeping(snap, 'aa', 0).map((op) => op.id)).toEqual(['gone.1.aa', 'n.0', 'told', 'o1']);
  });
  it('does nothing offline', async () => {
    raft.a.setOnline(false);
    expect(await runHousekeeping(A)).toBe(0);
  });
});
