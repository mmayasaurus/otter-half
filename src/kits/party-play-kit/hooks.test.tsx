// @vitest-environment happy-dom
import { act, useEffect } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as kit from './index';
import { COLL } from './config';
import { setPorts } from './ports';
import { idle, runtimeOrNull } from './runtime';
import type { Runtime } from './runtime';
import { sealOn } from './sealed';
import { createSessionOn, markWatchedOn } from './sessions';
import { finishPlayOn } from './finish';
import { FakeRaft } from './testing/fakeRaft';
import { THINKING_MS } from './presence';
import type { FinishResult, ModuleSessions, NewSession, PartnerState, PartySession, SealedAll, SealedStep, SessionView } from './types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raft: FakeRaft;
let B: Runtime;
let root: Root;
const init: NewSession<unknown, unknown> = { moduleId: 'party-rather', mode: 'classic', pace: 'async', reveal: 'per-step', config: {}, steps: ['x', 'y'] };
const settle = (): Promise<void> => act(async () => { await raft.settle(); await idle(); await raft.settle(); });
/** This phone (A) shows `children` inside the providers. */
async function show(children: ReactNode, moduleId = 'party-rather'): Promise<void> {
  await act(async () => { root.render(<kit.PartyProviders moduleId={moduleId}>{children}</kit.PartyProviders>); });
  await settle();
}

beforeEach(() => {
  raft = new FakeRaft();
  setPorts(raft.a.ports);
  B = raft.b.runtime();
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  setPorts();
});

describe('the public API', () => {
  it('is exactly the names of the spec (acceptance 2)', () => {
    expect(Object.keys(kit).sort()).toEqual([
      'FLAGS', 'MAX_BANKED', 'MAX_ENTRY_BYTES', 'MAX_STEPS', 'MAX_STEPS_PER_STEP', 'NOTE_MAX', 'PARTY_CATALOG', 'PartyError', 'PartyProviders',
      'RETAIN_DAYS', 'REWARDS', 'STALE_DAYS', 'STAMP_LABELS', 'barnacle', 'bucketsOf', 'checkCopy', 'closeEnough', 'comparePairs', 'createSession',
      'cursorOf', 'decodeEntry', 'encodeEntry', 'ensureHandoffSession', 'finishPlay', 'gameTitle', 'giveStamp', 'handoffSessionId', 'heartKeepsake',
      'isQuietContent', 'jsonEqual', 'leaveTo', 'matchLine', 'normalizeGuess', 'notifyPartner', 'partyLink', 'removeKeepsake', 'removeStamp',
      'revealedStepsOf', 'rewardDeckComplete', 'saveKeepsake', 'seeded', 'sessionLink', 'sessionStatus', 'tally', 'useAvailableGames',
      'useFinishReceipt', 'useHandoffResult', 'useKeepsakes', 'useModuleSessions', 'usePartnerState', 'usePartyEntry', 'usePartyLaunch',
      'usePartyStats', 'usePartyWaiting', 'useSealedAll', 'useSealedStep', 'useSession', 'useStamps', 'useStoryQueue',
    ]);
  });
  it('rejects outside the provider, and works from a game\'s very first effect', async () => {
    await expect(kit.createSession(init)).rejects.toMatchObject({ name: 'PartyError', code: 'no-provider' });
    let made: PartySession | undefined;
    function Game() {
      useEffect(() => { void kit.createSession(init).then((s) => { made = s; }); }, []);
      return null;
    }
    await show(<Game />);
    expect(made?.createdBy).toBe('aa');
    await act(async () => { root.render(null); });
    expect(runtimeOrNull()).toBeNull();
  });
});

describe('a round on this phone', () => {
  let view: SessionView;
  let step: SealedStep<string, string>;
  let all: SealedAll<string, string>;
  let lists: ModuleSessions;
  let receipt: FinishResult | undefined;
  function Round({ id }: { id: string | null }) {
    view = kit.useSession(id);
    const at = view.cursor && view.cursor.step >= 0 ? view.cursor.step : 0;
    step = kit.useSealedStep<string, string>(id ?? 'none', at);
    all = kit.useSealedAll<string, string>(id ?? 'none');
    lists = kit.useModuleSessions('party-rather');
    receipt = kit.useFinishReceipt(id);
    return null;
  }

  it('goes from loading to done', async () => {
    await show(<Round id={null} />);
    expect(view.status).toBe('loading');
    await show(<Round id="nope" />);
    expect([view.status, step.status]).toEqual(['missing', 'missing']);

    const s = await kit.createSession<unknown, string>({ ...init, steps: ['x', 'y'] });
    await show(<Round id={s.id} />);
    expect(view).toMatchObject({ status: 'ready', cursor: { phase: 'answer', step: 0 } });
    expect(step).toMatchObject({ delivery: 'none', canUnseal: false, partnerSealed: false });
    await act(async () => { await step.seal('mine', { prediction: 'p' }); });
    await settle();
    expect(view.cursor).toEqual({ phase: 'answer', step: 1 });
    expect(lists).toMatchObject({ banked: 1, canBank: true });
    expect(all.mine.map((e) => e.answer)).toEqual(['mine']);
    await act(async () => { await sealOn(B, s.id, 0, 'theirs'); });
    await settle();
    expect(view.cursor).toEqual({ phase: 'reveal', step: 0 });
    expect(step).toMatchObject({ revealed: true, watched: false, canUnseal: false, partner: { answer: 'theirs' } });
    expect(lists.toReveal).toHaveLength(1);
    await act(async () => { await step.markWatched(); });
    expect(view.cursor).toEqual({ phase: 'answer', step: 1 });
    await act(async () => { await step.seal('two'); });
    await settle();
    expect(kit.sessionLink(s)).toBe(`/f/party-rather/s/${s.id}`);
    await act(async () => { await sealOn(B, s.id, 1, 'two'); });
    await settle();
    expect(all).toMatchObject({ allRevealed: true, revealedSteps: [0, 1] });
    expect(kit.tally(kit.comparePairs(all.mine, all.partner))).toMatchObject({ answered: 2, same: 1, discoveries: 1 });
    await act(async () => { await view.markWatched(); });
    expect(view.cursor?.phase).toBe('done');
    expect(receipt).toBeUndefined();
    await act(async () => { await kit.finishPlay(view.session!, { tier: 'quick', outcome: { kind: 'shared' }, participants: ['aa', 'bb'] }); });
    await settle();
    expect(receipt).toEqual({ shells: 1, bondXp: 0, pearls: 1, capped: false });
    expect(lists.recent.map((x) => x.id)).toEqual([s.id]);
  });

  it('updates the receipt when the partner earns the Pearl', async () => {
    await finishPlayOn(raft.a.runtime(), { id: 'm', moduleId: 'party-trivia' }, { tier: 'quick', outcome: { kind: 'coop', stars: 2 }, participants: ['aa', 'bb'] });
    await show(<Round id="m" />);
    expect(receipt?.pearls).toBe(1);
    await act(async () => { await finishPlayOn(B, { id: 'm', moduleId: 'party-trivia' }, { tier: 'quick', outcome: { kind: 'coop', stars: 3 }, participants: ['aa', 'bb'] }); });
    await settle();
    expect(receipt?.pearls).toBe(2);
  });

  it('never offers a blank reveal while offline', async () => {
    const s = await createSessionOn(B, init);
    await sealOn(B, s.id, 0, 'theirs');
    await raft.settle();
    raft.a.setOnline(false);
    await show(<Round id={s.id} />);
    await act(async () => { await step.seal('mine'); });
    expect(view.cursor).toEqual({ phase: 'answer', step: 1 });
    await act(async () => { await step.seal('mine too'); });
    expect(view.cursor?.phase).toBe('waiting');
    await act(async () => { raft.a.setOnline(true); });
    await settle();
    expect(view.cursor).toEqual({ phase: 'reveal', step: 0 });
    expect(step.partner?.answer).toBe('theirs');
  });

  it('takes one back, and lets a private draft change offline', async () => {
    const s = await createSessionOn(raft.a.runtime(), { ...init, reveal: 'per-session' });
    await show(<Round id={s.id} />);
    await act(async () => { await step.seal('one'); });
    await settle();
    const first = await new Promise<SealedStep<string, string>>((resolve) => {
      function One() { resolve(kit.useSealedStep<string, string>(s.id, 0)); return null; }
      void show(<><Round id={s.id} /><One /></>);
    });
    raft.a.setOnline(false);
    expect(first.canUnseal).toBe(true);
    await act(async () => { await first.unseal(); });
    expect(view.cursor).toEqual({ phase: 'answer', step: 0 });
    raft.a.setOnline(true);
    await act(async () => { await view.withdraw(); });
    await settle();
    expect(view.session?.status).toBe('archived');
  });
});

describe('waiting for me', () => {
  it('counts across games and clears each notice once', async () => {
    const seen: { total: number; games: string[] }[] = [];
    function Hub() {
      const w = kit.usePartyWaiting();
      kit.useModuleSessions('party-rather');
      kit.useModuleSessions('party-fishy');
      seen.push({ total: w.total, games: Object.keys(w.byModule).sort() });
      return null;
    }
    const s = await createSessionOn(B, { ...init, steps: ['x'] });
    await sealOn(B, s.id, 0, 1);
    await createSessionOn(B, { ...init, moduleId: 'party-fishy' }).then((f) => sealOn(B, f.id, 0, 1));
    await raft.settle();
    await idle();
    expect(raft.inbox.size).toBe(2);
    await show(<Hub />, 'party-sandbar');
    expect(seen.at(-1)).toEqual({ total: 2, games: ['party-fishy', 'party-rather'] });
    expect(raft.cleared).toEqual([]);
    const A = raft.a.runtime();
    await act(async () => { await sealOn(A, s.id, 0, 1); });
    await settle();
    expect(raft.cleared).toEqual([]);
    await act(async () => { await markWatchedOn(A, s.id); });
    await settle();
    expect(raft.cleared).toEqual(['party:party-rather:aa']);
    expect(seen.at(-1)!.total).toBe(1);
  });
});

describe('the partner in the corner', () => {
  it('goes away, here, thinking, sealed', async () => {
    let p: PartnerState;
    let touchFromB = (): void => undefined;
    function Corner({ id }: { id: string }) { p = kit.usePartnerState(id, 0); return null; }
    const s = await createSessionOn(raft.a.runtime(), init);
    await show(<Corner id={s.id} />);
    vi.useFakeTimers();
    try {
      expect(p!.state).toBe('away');
      await act(async () => { raft.b.goTo(`/f/party-rather/s/${s.id}`); });
      expect(p!.state).toBe('here');
      touchFromB = () => raft.b.send('party-play-kit.live', { t: 'touch', sid: s.id, step: 0 });
      await act(async () => touchFromB());
      expect(p!.state).toBe('thinking');
      await act(async () => { vi.advanceTimersByTime(THINKING_MS + 10); });
      expect(p!.state).toBe('here');
      p!.touch();
      p!.touch();
      expect(raft.a.sent).toHaveLength(1);
      raft.time += 3000;
      p!.touch();
      expect(raft.a.sent).toHaveLength(2);
      await act(async () => { await sealOn(B, s.id, 0, 1); });
      expect(p!.state).toBe('sealed');
      await act(async () => { raft.b.setOnline(false); });
      raft.time += 3000;
      p!.touch();
      expect(raft.a.sent).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('shelf, stats, catalog and launch hooks', () => {
  it('read what the actions wrote', async () => {
    raft.installed = [{ id: 'party-fishy', icon: 'F', status: 'ready' }];
    const launch = { playlistId: 'n1', stepIndex: 0, returnTo: '/f/party-date-night/n/n1' };
    let out: Record<string, unknown> = {};
    let queue: ReturnType<typeof kit.useStoryQueue>;
    function All() {
      queue = kit.useStoryQueue();
      out = {
        keepsakes: kit.useKeepsakes({ kind: 'book', limit: 1 }).map((k) => k.title), stories: queue.items.map((i) => i.text), stamps: kit.useStamps().map((x) => x.stamp),
        games: kit.useAvailableGames().map((g) => g.id), launch: kit.usePartyLaunch(), entry: kit.usePartyEntry(), result: kit.useHandoffResult('n1', 0)?.summaryLine,
        sessions: kit.usePartyStats('_party').max.sessions,
      };
      return null;
    }
    raft.a.goTo('/x', new URL(kit.partyLink('party-fishy', { ...launch, rounds: 2 }), 'http://x').pathname.replace('/f/party-fishy', ''));
    await show(<All />, 'party-fishy');
    const k = { moduleId: 'party-yarn', kind: 'book' as const, by: ['aa'], preview: {}, link: '/f/party-yarn/b/1' };
    await act(async () => {
      await kit.saveKeepsake({ ...k, title: 'Older' });
      raft.time += 1;
      const { id } = await kit.saveKeepsake({ ...k, title: 'Newer' });
      await kit.heartKeepsake(id, true);
      await kit.saveKeepsake({ ...k, kind: 'title', title: 'List' });
      await queue.add('That ferry', { moduleId: 'party-fishy' });
      await kit.giveStamp('bb', 'funniest', { moduleId: 'party-fishy', label: 'x' });
      const r = await kit.finishPlay({ id: 'm', moduleId: 'party-fishy', launch }, { tier: 'quick', outcome: { kind: 'shared' }, participants: ['aa', 'bb'] });
      kit.leaveTo(r.returnTo!);
    });
    await settle();
    const full = { ...launch, rounds: 2 };
    expect(out).toEqual({
      keepsakes: ['Newer'], stories: ['That ferry'], stamps: ['funniest'], games: ['party-fishy'], launch: full, entry: { rounds: 2, launch: full },
      result: 'Played Something Fishy', sessions: 1,
    });
    expect(raft.a.wentTo).toEqual([launch.returnTo]);
    await act(async () => { await queue.markTold(queue.items[0]!.id); await queue.remove(queue.items[0]!.id); });
    await settle();
    expect(out.stories).toEqual([]);
    expect(raft.a.list(COLL.keepsakes)).toHaveLength(3);
  });
});
