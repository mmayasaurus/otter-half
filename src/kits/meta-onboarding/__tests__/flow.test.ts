// Launching and joining as the screens run them, and the adapter pieces that need no server.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, OfflineError, type Session, type Space } from '@/core/sdk';
import { isBusyPath } from '../OnboardingHost';
import { PREFS, type JourneyDoc, type WelcomeDraft } from '../docs';
import { joinFailure } from '../live/errors';
import { isAshore, isOnTrial, raftOf, toRaftInfo, trialMark } from '../live/raft';
import { keyCheck } from '../logic/keycheck';
import { askMe } from '../logic/pairing';
import { canResume, flowOf, runJoin, runLaunch } from '../ops/flow';
import { readPendingCode } from '../ops/pairing';
import { makePhone, type Phone } from '../testing/phone';
import { FakeServer } from '../testing/server';

const LOOK = { fur: '#5f707b', belly: '#e4e9e6' };
const draftOf = (p: Partial<WelcomeDraft>): WelcomeDraft => ({ id: 'd', step: 'raft', name: 'Ada', color: '#e2654a', otter: LOOK, touchedAt: 0, ...p });

describe('the two big moments', () => {
  let server: FakeServer;
  let a: Phone;
  let b: Phone;
  beforeEach(() => {
    vi.useFakeTimers();
    server = new FakeServer();
    a = makePhone(server);
    b = makePhone(server, { path: '/welcome/otter' });
  });
  afterEach(() => { vi.useRealTimers(); });
  const run = async <T,>(job: Promise<T>): Promise<T> => {
    await vi.advanceTimersByTimeAsync(3000);
    return job;
  };
  const launch = async (raftName = '  The   Kelp Knot ') => {
    const draft = draftOf({ raftName });
    a.prefs.set(PREFS.draft, draft);
    return run(runLaunch(a.env, draft));
  };
  const join = (code: string) => {
    const draft = draftOf({ step: 'otter', name: 'Bo', joining: { code, peek: null } });
    b.prefs.set(PREFS.draft, draft);
    return run(runJoin(b.env, draft));
  };

  it('a launch tidies the name, ends at the invite and puts the draft away', async () => {
    expect(await launch()).toBe(true);
    expect(a.raft()?.name).toBe('The Kelp Knot');
    expect(a.location().path).toBe('/welcome/invite');
    expect(a.env.prefs.get(PREFS.draft, null)).toBeNull();
    expect(flowOf(a.env).kind).toBe('idle');
  });
  it('a launch without a connection says so and keeps everything typed', async () => {
    a.set({ offline: true });
    expect(await launch()).toBe(false);
    expect(flowOf(a.env)).toEqual({ kind: 'launch-failed', reason: 'offline' });
    expect(a.env.prefs.get<WelcomeDraft | null>(PREFS.draft, null)).toMatchObject({ name: 'Ada', raftName: '  The   Kelp Knot ' });
    a.set({ offline: false });
    expect(await launch()).toBe(true);
    expect(server.rafts.size).toBe(1);
  });
  it('two quick taps launch one Raft', async () => {
    const draft = draftOf({ raftName: 'Twice' });
    a.prefs.set(PREFS.draft, draft);
    const both = Promise.all([runLaunch(a.env, draft), runLaunch(a.env, draft)]);
    expect(await run(both)).toEqual([true, false]);
    expect(server.rafts.size).toBe(1);
  });
  it('a join ends on the arrival screen', async () => {
    await launch();
    expect(await join(a.raft()?.code?.code ?? '')).toBe(true);
    expect(b.location().path).toBe('/welcome/aboard');
    expect(a.raft()?.members).toHaveLength(2);
  });
  const kept = () => b.env.prefs.get<WelcomeDraft | null>(PREFS.draft, null);
  it('a lost answer keeps the attempt, and running it again gives the same seat', async () => {
    await launch();
    const code = a.raft()?.code?.code ?? '';
    b.loseNextJoinAnswer();
    expect(await join(code)).toBe(false);
    expect(a.raft()?.members).toHaveLength(2); // the seat is taken, and nobody here knows
    expect(kept()).toMatchObject({ step: 'join', joining: { code }, problem: { reason: 'offline', code } });
    expect(await b.env.identity.peekCode(code)).toEqual({ ok: false, reason: 'full' });
    const draft = kept();
    expect(canResume(b.env, draft, code)).toBe(true);
    expect(canResume(b.env, draft, 'K7M4QX')).toBe(false);
    expect(await run(runJoin(b.env, draft as WelcomeDraft))).toBe(true);
    expect(a.raft()?.members.map((m) => m.name)).toEqual(['Ada', 'Bo']);
    expect(b.env.prefs.get(PREFS.attempt, null)).toBeNull();
  });
  it('a plain no ends the attempt', async () => {
    expect(await join('K7M4QX')).toBe(false);
    expect(canResume(b.env, kept(), 'K7M4QX')).toBe(false);
    expect(b.env.prefs.get(PREFS.attempt, null)).toBeNull();
  });
  it('an app closed in the middle of joining finds its way back to the code', async () => {
    await launch();
    const code = a.raft()?.code?.code ?? '';
    const joining = join(code);
    expect(kept()).toMatchObject({ step: 'join', joining: { code } });
    expect(readPendingCode(b.env)).toBe(code);
    expect(canResume(b.env, kept(), code)).toBe(true);
    expect(await joining).toBe(true);
    expect(readPendingCode(b.env)).toBeUndefined();
  });
  it('a failed join goes back to the code with the reason, name and otter intact', async () => {
    expect(await join('K7M4QX')).toBe(false);
    expect(b.location().path).toBe('/join');
    expect(b.env.prefs.get<WelcomeDraft | null>(PREFS.draft, null)).toMatchObject({ name: 'Bo', otter: LOOK, problem: { reason: 'unknown', code: 'K7M4QX' } });
  });
});

describe('reading today\'s session', () => {
  const member = (id: string, joinedAt: number) => ({ id, name: id, color: '#e2654a', otter: LOOK, joinedAt }) as unknown as Space['members'][number];
  const space = (...ids: string[]): Space => ({ id: 's', name: 'Raft', createdAt: 5, members: ids.map(member) });
  const journey: JourneyDoc = { v: 1, startedAt: 5, launched: true };

  it('asks only the first member of a Raft launched here', () => {
    const launched = { loading: false, journey };
    expect(askMe(toRaftInfo(space('a', 'b'), 'a', launched))).toBe(true);
    expect(askMe(toRaftInfo(space('a', 'b'), 'b', launched))).toBe(false);
    expect(isOnTrial(toRaftInfo(space('a', 'b'), 'b', launched))).toBe(true);
    expect(isOnTrial(toRaftInfo(space('a', 'b'), 'a', launched))).toBe(false);
    const b = toRaftInfo(space('a', 'b'), 'b', launched);
    expect(trialMark(b, launched.journey)).toBe(b.id);
    expect(trialMark({ ...b, confirmedMemberId: 'b' }, launched.journey)).toBeNull();
    // Signing out empties the documents first: that must not wipe out the reason to say "back ashore".
    const emptied = { loading: false };
    expect(trialMark(toRaftInfo(space('a', 'b'), 'b', emptied), undefined)).toBeUndefined();
  });
  it('asks nobody while reading, on other Rafts, or after a yes', () => {
    for (const facts of [{ loading: true, journey }, { loading: false }, { loading: false, journey, confirm: { memberId: 'b', by: 'a' } }]) {
      expect(askMe(toRaftInfo(space('a', 'b'), 'a', facts))).toBe(false);
      expect(isOnTrial(toRaftInfo(space('a', 'b'), 'b', facts))).toBe(false);
    }
  });
  it('the first aboard is whoever joined first, in whatever order the list comes', () => {
    const s = space('a', 'b');
    expect(toRaftInfo({ ...s, members: s.members.toReversed() }, 'b', { loading: false, journey }).firstAboard).toBe('a');
  });
  it('a yes for someone else does not count', () => {
    expect(askMe(toRaftInfo(space('a', 'c'), 'a', { loading: false, journey, confirm: { memberId: 'b', by: 'a' } }))).toBe(true);
  });
  it('is ashore when the server ended a trial, not after signing out myself', () => {
    const out: Session = { status: 'signed-out', space: null, me: null, partner: null };
    expect(isAshore({ ...out, endedBy: 'server' }, 'raft')).toBe(true);
    expect(isAshore(out, 'raft')).toBe(true);
    expect(isAshore({ ...out, endedBy: 'me' }, 'raft')).toBe(false);
    expect(isAshore({ ...out, endedBy: 'server' }, null)).toBe(false);
    expect(isAshore({ ...out, status: 'loading' }, 'raft')).toBe(false);
  });
  it('tells reading, signed out and swapping apart', () => {
    const none: Session = { status: 'loading', space: null, me: null, partner: null };
    expect(raftOf(none, { loading: true }, false)).toBeUndefined();
    expect(raftOf({ ...none, status: 'signed-out' }, { loading: false }, false)).toBeNull();
    expect(raftOf({ ...none, status: 'signed-out' }, { loading: false }, true)).toBeUndefined();
    const s = space('a');
    expect(raftOf({ status: 'ready', space: s, me: s.members[0], partner: null }, { loading: false }, false)).toMatchObject({ id: 's', me: 'a', firstAboard: 'a', launched: false });
  });
  it('names what went wrong, and lets a real bug through', () => {
    expect(joinFailure(new OfflineError())).toBe('offline');
    expect(joinFailure(new ApiError('bad_code', '', 404))).toBe('unknown');
    expect(joinFailure(new ApiError('raft_full', '', 409))).toBe('full');
    expect(joinFailure(new ApiError('rate_limited', '', 429))).toBe('slow-down');
    expect(joinFailure(new ApiError('internal', '', 500))).toBe('offline');
    expect(() => joinFailure(new TypeError('x'))).toThrow(TypeError);
  });
});

describe('small rules', () => {
  it('the question waits outside live games only', () => {
    for (const path of ['/f/arcade-x', '/f/word-y/match/1', '/f/table-z', '/f/party-q', '/f/rpg-a']) expect(isBusyPath(path)).toBe(true);
    for (const path of ['/', '/f/us-lists', '/f/pet-cove', '/hub', '/welcome/crates']) expect(isBusyPath(path)).toBe(false);
  });
  it('the key check blanks two words, offers four chips and is stable', () => {
    const words = ['kettle', 'harbour', 'pebble', 'lantern', 'biscuit', 'willow'];
    for (let i = 0; i < 40; i++) {
      const { blanks, chips } = keyCheck(words, `s${i}`);
      expect(new Set(blanks).size).toBe(2);
      expect(new Set(chips).size).toBe(4);
      expect(blanks.every((n) => chips.includes(words[n]))).toBe(true);
      expect(keyCheck(words, `s${i}`)).toEqual({ blanks, chips });
    }
  });
});
