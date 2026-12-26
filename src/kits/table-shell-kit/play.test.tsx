// @vitest-environment happy-dom
// The controller, the frame and the screen against a hand-made session: no SDK, no server, no other writes than useMySetting.
import { StrictMode, act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchSummary, PlayResult, SoloSession, TableSession } from '@/kits/table-core-kit';

const env = vi.hoisted(() => ({
  comfort: { confirm: 'auto', speed: 1, leftHanded: false, ghost: 'on' } as Record<string, unknown>, hints: false, session: null as unknown, solo: null as unknown,
  matches: [] as unknown[], results: [] as unknown[], partner: { id: 'm-robin', name: 'Robin', color: '#d9704f', joinedAt: 2 } as unknown, url: '', settings: [] as unknown[],
  created: [] as unknown[], create: null as unknown, opts: [] as unknown[], look: null as unknown,
  today: '2027-03-04', ours: {} as object, tell: new Set<() => void>(),
}));

vi.mock('@/core/fx', async (original) => ({
  ...(await original<object>()), sfx: { play: vi.fn(), tone: vi.fn() }, haptics: { tap: vi.fn(), light: vi.fn(), medium: vi.fn(), success: vi.fn(), heavy: vi.fn() }, useReducedMotion: () => false,
  celebrate: vi.fn(),
}));
vi.mock('@/core/services', () => ({ day: { today: () => env.today }, useMySetting: (key: string, fallback: unknown) => [fallback, (v: unknown) => { env.settings.push([key, v]); return Promise.resolve(); }] }));
vi.mock('@/core/sdk', async (original) => {
  const session = () => ({ status: 'ready', me: { id: 'm-sam', name: 'Sam', color: '#2f8f83', joinedAt: 1 }, partner: env.partner, members: [], online: true });
  return { ...(await original<object>()), useSession: session, usePartner: () => env.partner, useMe: () => session().me, usePresence: () => ({}) };
});
vi.mock('@/core/nav', async () => {
  const { useMemo, useState, useEffect } = await import('react');
  const listeners = new Set<() => void>();
  return {
    useNav: () => {
      const [, bump] = useState(0);
      useEffect(() => {
        const f = () => bump((n) => n + 1);
        listeners.add(f);
        f(); // the address may have changed before this subscribed
        return () => void listeners.delete(f);
      }, []);
      const { url } = env;
      return useMemo(() => ({
        featureId: 'table-x', path: '/', full: '/f/table-x', query: new URLSearchParams(url), open: vi.fn(), back: vi.fn(),
        go: (to: string) => { env.url = to.split('?')[1] ?? ''; window.history.replaceState({ ohDepth: 1 }, ''); for (const f of listeners) f(); },
      }), [url]);
    },
  };
});
vi.mock('@/kits/table-core-kit', async (original) => {
  const real = await original<typeof import('@/kits/table-core-kit')>();
  const { useEffect, useReducer } = await import('react');
  return {
    ...real,
    // shared by every place that reads it, as the stored document is
    useComfort: () => {
      const [, bump] = useReducer((n: number) => n + 1, 0);
      useEffect(() => {
        env.tell.add(bump);
        return () => void env.tell.delete(bump);
      }, []);
      return [env.comfort, (patch: object) => { env.comfort = { ...env.comfort, ...patch }; env.tell.forEach((f) => f()); }];
    }, useLearnerHints: () => env.hints, useSeries: () => null,
    useResults: () => env.results, useTableMatches: () => ({ matches: env.matches, loading: false }),
    useOurRules: (_g: string, specs: never) => ({ rules: real.defaultRules(specs), saved: false, save: vi.fn(), ...env.ours }),
    useTableSession: (_game: unknown, _id: string, opts: unknown) => { env.opts.push(opts); return env.session; },
    useSoloSession: () => env.solo,
    createTableMatch: (_game: unknown, o: unknown) => { env.created.push(o); return env.create; },
  };
});

import { celebrate, sfx } from '@/core/fx';
import { UiRoot } from '@/core/ui';
import { TableError, catalogEntry } from '@/kits/table-core-kit';
import { duo } from './bench/duo';
import type { Duo, DuoEvent, DuoMove } from './bench/duo';
import { pebbles } from './bench/pebbles';
import type { Pile, Take, Took } from './bench/pebbles';
import { shells } from './bench/shells';
import { STAKE_IDEAS } from './copy';
import { TIDE_SEAT, fakeSession, seat } from './dev/fake';
import type { Fake } from './dev/fake';
import { TableGameScreen } from './TableGameScreen';
import { TableShell } from './TableShell';
import { usePlayEvents } from './usePlayEvents';
import type { AnyTableDef, ViewProps } from './types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const pile = (n: number, turn: 0 | 1 = 0): Pile => ({ pile: n, turn, taken: [0, 0], most: 3 });
let host: HTMLElement;
let root: Root;
let props: ViewProps<Pile, Take, Took>;
let answers = true;

/** A View that only records what it is given. */
function Probe(p: ViewProps<Pile, Take, Took>): ReactElement {
  props = p;
  usePlayEvents(p.playing, answers ? p.onPlayed : () => {}, () => new Promise((done) => setTimeout(done, 100)));
  return <output data-pile={p.view.pile}>{p.view.pile}</output>;
}
const def: AnyTableDef = { ...pebbles, View: Probe, bot: undefined };
const solo = (over: Partial<SoloSession<any, any, any>> = {}): SoloSession<any, any, any> =>
  ({ ...fakeSession(pebbles.game, pile(14), { mode: 'solo', seats: [seat(0), seat(1, TIDE_SEAT)] }), empty: true, restart: vi.fn(), ...over });

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
async function open(session: unknown, d: AnyTableDef = def, url = 'm=match-1'): Promise<void> {
  env.session = session ?? fakeSession(pebbles.game, pile(14));
  env.url = url;
  act(() => root.render(<StrictMode><TableGameScreen def={d} /></StrictMode>));
  await settle();
}
async function become(session: unknown, d: AnyTableDef = def): Promise<void> {
  env.session = session;
  act(() => root.render(<StrictMode><TableGameScreen def={{ ...d }} /></StrictMode>));
  await settle();
}
const text = (selector: string): string => document.querySelector(selector)?.textContent ?? '';
const shown = (): string => host.querySelector('output')?.dataset.pile ?? '';
const find = (name: string | RegExp): HTMLElement | undefined =>
  [...document.querySelectorAll<HTMLElement>('button, [role="menuitem"]')].find((b) => {
    const label = b.getAttribute('aria-label') ?? b.textContent ?? '';
    return typeof name === 'string' ? label === name : name.test(label);
  });
async function press(name: string | RegExp): Promise<void> {
  const el = find(name);
  if (!el) throw new Error(`no button ${name} in: ${[...document.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent).join(' | ')}`);
  act(() => el.click());
  await settle();
}
/** Closes a sheet and lets its step in the history go, so the next test starts without one. */
async function escape(): Promise<void> {
  act(() => void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  await settle(1000);
}
const took = (n: number, by: 0 | 1, count: number, from: number) => ({ n, seat: by, by: by === 0 ? 'm-sam' : 'm-robin', move: { take: count }, events: [{ t: 'take' as const, seat: by, count, from }], at: 0 });

beforeEach(() => {
  window.history.replaceState(null, '');
  vi.useFakeTimers();
  vi.clearAllMocks();
  answers = true;
  Object.assign(env, { hints: false, ours: {}, today: '2027-03-04', matches: [], results: [], partner: { id: 'm-robin', name: 'Robin', color: '#d9704f', joinedAt: 2 }, settings: [], created: [], create: Promise.resolve({ matchId: 'new-1' }), opts: [], solo: solo() });
  env.comfort = { confirm: 'auto', speed: 1, leftHanded: false, ghost: 'on' };
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('proposing', () => {
  it('away: preview, a second tap commits, and nothing is written before', async () => {
    const s = fakeSession(pebbles.game, pile(14), { play: vi.fn(() => new Promise<PlayResult<any>>(() => {})) });
    await open(s);
    expect(text('[data-status]')).toBe('Your go');
    act(() => props.propose({ take: 2 }));
    expect(text('[data-status]')).toBe('Happy with that?');
    expect(props.proposed).toEqual({ take: 2 });
    expect(s.calls).toContain('ghost {"take":2}');
    act(() => props.propose({ take: 2 }));
    expect(s.play).not.toHaveBeenCalled(); // too quick to be meant
    await settle(400);
    act(() => props.propose({ take: 2 }));
    expect(s.play).toHaveBeenCalledTimes(1);
    act(() => props.propose({ take: 3 }));
    expect(s.play).toHaveBeenCalledTimes(1); // one at a time
    expect(text('[data-status]')).toBe('Playing…');
  });

  it('"always ask" commits with the button only', async () => {
    env.comfort = { ...env.comfort, confirm: 'always' };
    const s = fakeSession(pebbles.game, pile(14), { partnerHere: true, play: vi.fn(() => new Promise<PlayResult<any>>(() => {})) });
    await open(s);
    act(() => props.propose({ take: 2 }));
    await settle(400);
    act(() => props.propose({ take: 2 }));
    expect(s.play).not.toHaveBeenCalled();
    await press('Play');
    expect(s.play).toHaveBeenCalledWith({ take: 2 }, undefined);
  });

  it('several steps: proposing the same turn again commits it only where the View asks for that', async () => {
    const steps: AnyTableDef = { ...def, layout: { ...def.layout, multiStep: true } };
    const s = fakeSession(pebbles.game, pile(14));
    await open(s, steps);
    const again = async (repeat?: 'commit'): Promise<void> => {
      act(() => props.propose({ take: 2 }, repeat ? { repeat } : {}));
      await settle(400);
    };
    const played = (): string[] => s.calls.filter((c) => c.startsWith('play'));
    await again();
    await again();
    expect(played()).toEqual([]);
    env.comfort = { ...env.comfort, confirm: 'always' };
    await become(s, steps);
    await again('commit');
    expect(played()).toEqual([]);
    env.comfort = { ...env.comfort, confirm: 'auto' };
    await become(s, steps);
    await again('commit');
    expect(played().map((c) => c.trim())).toEqual(['play {"take":2}']);
  });

  it('a written postcard survives a change of mind', async () => {
    const s = fakeSession(pebbles.game, pile(14), { play: vi.fn(() => new Promise<PlayResult<any>>(() => {})) });
    await open(s);
    act(() => props.propose({ take: 2 }, { note: 'Your go, sleepyhead' }));
    act(() => props.propose({ take: 3 }));
    await press('Play');
    expect(s.play).toHaveBeenCalledWith({ take: 3 }, { note: 'Your go, sleepyhead' });
  });

  it('explains what is not on, and whose go it is', async () => {
    await open(fakeSession(pebbles.game, pile(14)));
    act(() => props.propose({ take: 4 }));
    expect(text('[data-caption]')).toContain('3 is the most you can carry.');
    await become(fakeSession(pebbles.game, pile(14, 1)));
    await settle(5000);
    act(() => props.propose({ take: 1 }));
    expect(text('[data-caption]')).toContain('Robin');
    expect(text('[data-status]')).toContain("Robin's go");
  });

  it('offline: the move waits as a proposal and goes out exactly once', async () => {
    const play = vi.fn(() => Promise.resolve<PlayResult<any>>({ ok: false, reason: 'offline', message: 'No connection.' }));
    const s = fakeSession(pebbles.game, pile(14), { play });
    await open(s);
    act(() => props.propose({ take: 2 }));
    await press('Play');
    await settle(10);
    expect(text('[data-banner]')).toContain('offline');
    expect(props.proposed).toEqual({ take: 2 });
    expect(find('Try again')).toBeDefined();
    await become({ ...s, online: false });
    play.mockImplementation(() => new Promise(() => {}));
    await become({ ...s, online: true });
    await become({ ...s, online: true });
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('a held move is dropped when the match has moved on', async () => {
    const play = vi.fn(() => Promise.resolve<PlayResult<any>>({ ok: false, reason: 'offline', message: 'No connection.' }));
    const s = fakeSession(pebbles.game, pile(14), { play });
    await open(s);
    act(() => props.propose({ take: 3 }));
    await press('Play');
    await settle(10);
    await become({ ...s, online: false });
    await become({ ...fakeSession(pebbles.game, pile(2), { commitNo: 2, play }), online: true });
    await settle(50);
    expect(play).toHaveBeenCalledTimes(1);
    expect(props.proposed).toBeNull();
  });

  it('a refused move clears itself and says why', async () => {
    const s = fakeSession(pebbles.game, pile(14), { play: () => Promise.resolve<PlayResult<any>>({ ok: false, reason: 'stale', message: 'The table changed.' }) });
    await open(s);
    act(() => props.propose({ take: 2 }));
    await press('Play');
    await settle(10);
    expect(text('[data-caption]')).toContain('The table changed.');
    expect(props.proposed).toBeNull();
    expect(props.interactive).toBe(true);
  });
});

describe('a move lined up on a position that goes away', () => {
  const mine = (over: Partial<TableSession<any, any, any>> = {}): Fake => fakeSession(pebbles.game, pile(12), { commitNo: 1, ...over });
  const theirs = (over: Partial<TableSession<any, any, any>> = {}): Fake => fakeSession(pebbles.game, pile(14, 1), { commitNo: 1, ...over });

  it('goes when I grant the take-back, and I am told what happened', async () => {
    const s = mine({ asking: { kind: 'takeback', mine: false } });
    await open(s);
    act(() => props.propose({ take: 1 }));
    expect(text('[data-status]')).toBe('Happy with that?');
    await press('Sure');
    expect(s.calls).toContain('answerTakeback true');
    const after = theirs();
    await become(after);
    expect(shown()).toBe('14');
    expect(props.proposed).toBeNull();
    expect(after.calls).toContain('ghost null');
    expect(text('[data-status]')).toBe("Robin's go. We'll let you know when it's yours.");
    expect(find('Undo')).toBeUndefined();
    expect(text('[data-caption]')).toContain('Robin has that one back.');
    expect(text('[data-log]')).toContain('Robin has that one back.');
    // and nothing of it comes back with my next go
    await become(fakeSession(pebbles.game, pile(11), {
      commitNo: 2, catchUp: { key: 'run-3', seat: 1, by: 'm-robin', events: took(2, 1, 3, 14).events, lines: ['Robin takes 3 pebbles.'], live: true, truncated: false } as never,
    }));
    await settle(300);
    expect(shown()).toBe('11');
    expect(text('[data-status]')).toBe('Your go');
    expect(find('Play')).toBeUndefined();
  });

  it('goes when they take back a move by themselves', async () => {
    await open(mine());
    act(() => props.propose({ take: 1 }));
    await become(theirs({ notice: { key: 'n1', kind: 'retracted', text: 'Robin took that one back.' } }));
    expect(props.proposed).toBeNull();
    expect(text('[data-caption]')).toContain('Robin took that one back.');
    expect(text('[data-status]')).toContain("Robin's go");
  });

  it('stays when I say "Play on"', async () => {
    await open(mine({ asking: { kind: 'takeback', mine: false } }));
    act(() => props.propose({ take: 1 }));
    await press('Play on');
    await become(mine());
    expect(props.proposed).toEqual({ take: 1 });
    expect(text('[data-caption]')).not.toContain('has that one back');
  });

  it('the asker hears it too', async () => {
    await open(fakeSession(pebbles.game, pile(12, 1), { commitNo: 1, asking: { kind: 'takeback', mine: true } }));
    await become(fakeSession(pebbles.game, pile(14), { commitNo: 1 }));
    expect(text('[data-caption]')).toContain('Robin gave it back. Go again.');
  });
});

describe('both set up at once', () => {
  const seats = [seat(0, { isMe: false }), seat(1, { isMe: true })] as never;
  const table = (first: Duo['first'], over: Partial<TableSession<Duo, DuoMove, DuoEvent>> = {}): Fake<Duo, DuoMove, DuoEvent> =>
    fakeSession(duo.game, { first, extra: [null, null] }, { me: 1, seats, ...over });

  it('knows that both are in when the other one got there in the same second', async () => {
    let landed: (r: PlayResult<any>) => void = () => {};
    const play = vi.fn(() => new Promise<PlayResult<any>>((resolve) => { landed = resolve; }));
    const d: AnyTableDef = duo;
    await open(table([null, null], { play }), d);
    await press('Pick 1');
    await press('Pick 3');
    await press('Lock them in');
    expect(play).toHaveBeenCalledTimes(1);
    landed({ ok: true, commitNo: 2 } as PlayResult<any>);
    await become(table([[2, 4], [1, 3]], { play, commitNo: 2, justPlayed: { key: 'j1', by: 'me', events: [{ t: 'set', seat: 1, picks: [1, 3] }] } as never }), d);
    await settle(1000);
    expect(text('[data-status]')).toBe("Sam's go. We'll let you know when it's yours.");
  });

  it('their half taken back leaves my half-built turn alone', async () => {
    await open(table([[2, 4], null], { commitNo: 1, toMove: 'both' }), duo);
    await press('Pick 1');
    await press('Pick 3');
    expect(text('[data-status]')).toBe('Happy with that?');
    await become(table([null, null], { commitNo: 1, notice: { key: 'n2', kind: 'retracted', text: 'Sam took that one back.' } }), duo);
    expect(text('[data-status]')).toBe('Happy with that?');
  });
});

it('comfort reaches the match under the sheet at once', async () => {
  await open(fakeSession(pebbles.game, pile(14), { partnerHere: true }));
  expect(props.policyFor({ take: 1 })).toBe('instant-undo');
  await press('Game menu');
  await press('Comfort');
  await settle(500);
  const choose = (name: string): void => act(() => [...document.querySelectorAll<HTMLElement>('[role="dialog"] [role="radio"]')].find((x) => x.textContent === name)!.click());
  choose('Always');
  choose('2×');
  expect(props.policyFor({ take: 1 })).toBe('preview');
  expect(props.comfort).toMatchObject({ confirm: 'always', speed: 2 });
  await escape();
});

describe('Catch-up', () => {
  const turns = [took(1, 0, 1, 14), took(2, 1, 2, 13), took(3, 1, 1, 11), took(4, 1, 1, 10)];
  const at = [14, 13, 11, 10, 9];
  const missed = (count = 3): Fake =>
    fakeSession(pebbles.game, pile(9), {
      commitNo: 4, history: () => Promise.resolve(turns), stateAt: (n) => Promise.resolve(pile(at[n]!)),
      catchUp: { key: 'run-1', seat: 1, by: 'm-robin', events: turns.slice(4 - count).flatMap((t) => t.events), lines: ['Robin takes 2 pebbles.', 'Robin takes a pebble.', 'Robin takes a pebble.'].slice(3 - count), live: false, truncated: false } as never,
    });

  it('starts at the old position, plays each commit, then hands over', async () => {
    const s = missed();
    await open(s);
    const seen = new Set([shown()]);
    expect(shown()).toBe('13');
    expect(text('[data-catchup]')).toContain('Robin takes 2 pebbles.');
    expect(props.interactive).toBe(false);
    for (let i = 0; i < 40; i++) {
      await settle(100);
      seen.add(shown());
    }
    expect([...seen]).toEqual(['13', '11', '10', '9']);
    expect(host.querySelector('[data-catchup]')).toBeNull();
    expect(text('[data-status]')).toBe('Your go');
    expect(s.calls.filter((c) => c === 'markSeen')).toHaveLength(1);
    expect(text('[data-log]')).toContain('Your go');
    await press('Watch that again');
    await settle(20);
    expect(shown()).toBe('13');
    await press('Skip');
    expect(shown()).toBe('9');
  });

  it('after a long absence the last eight play, and the rest are counted', async () => {
    const many = Array.from({ length: 12 }, (_, i) => took(i + 1, 1, 1, 14 - i));
    await open(fakeSession(pebbles.game, pile(2), {
      commitNo: 12, history: () => Promise.resolve(many), stateAt: (n) => Promise.resolve(pile(14 - n)),
      catchUp: { key: 'run-12', seat: 1, by: 'm-robin', events: many.flatMap((t) => t.events), lines: many.map(() => 'Robin takes a pebble.'), live: false, truncated: false } as never,
    }));
    expect(shown()).toBe('10'); // where the ninth-last move left it
    expect(text('[data-catchup]')).toContain('Earlier: 4 more moves');
    const seen = new Set([shown()]);
    for (let i = 0; i < 90; i++) {
      await settle(100);
      seen.add(shown());
    }
    expect([...seen]).toEqual(['10', '9', '8', '7', '6', '5', '4', '3', '2']);
    expect(host.querySelector('[data-catchup]')).toBeNull();
  });

  it('Skip ends it at once', async () => {
    await open(missed());
    await press('Skip');
    await settle(10);
    expect(shown()).toBe('9');
    expect(props.interactive).toBe(true);
  });

  it('a slow history jumps ahead and says what happened', async () => {
    await open({ ...missed(), history: () => new Promise(() => {}) });
    expect(shown()).toBe('');
    await settle(1300);
    expect(shown()).toBe('9');
    expect(text('[data-caption]')).toContain('Robin takes 2 pebbles.');
  });

  it('a postcard still arrives when the history is slow, and Replay is there once the moves are', async () => {
    const s = missed();
    let answer: (all: typeof turns) => void = () => {};
    await open({ ...s, catchUp: { ...s.catchUp!, note: 'Back after tea' }, history: () => new Promise((done) => { answer = done; }) });
    await settle(1300);
    expect(shown()).toBe('9');
    expect(text('[data-postcard]')).toContain('Back after tea');
    expect(find('Watch that again')).toBeUndefined();
    answer(turns);
    await settle(20);
    await press('Watch that again');
    await settle(20);
    expect(shown()).toBe('13');
  });

  it('a postcard comes along when its own move is hidden from me', async () => {
    const hidden = { ...took(3, 1, 1, 11), events: [], note: 'Guess what I drew' };
    const s = missed(1);
    await open({ ...s, history: () => Promise.resolve([turns[0], hidden, turns[3]]), catchUp: { ...s.catchUp!, events: turns[3]!.events, truncated: true, note: hidden.note } });
    await settle(1500);
    expect(shown()).toBe('9');
    expect(text('[data-postcard]')).toContain('Guess what I drew');
  });

  it.each([true, false])("plays their move and the one the table played for me, each on its own (watching: %s)", async (live) => {
    const start = fakeSession(pebbles.game, pile(14, 1), { partnerHere: live });
    const theirs = took(1, 1, 2, 14);
    const forced = { ...took(2, 0, 1, 12), auto: true };
    const after = fakeSession(pebbles.game, pile(11, 1), {
      partnerHere: live, commitNo: 2, history: () => Promise.resolve([theirs, forced]), stateAt: (n) => Promise.resolve(pile([14, 12, 11][n]!)),
      catchUp: { key: 'run-2', from: 1, seat: 1, by: 'm-robin', events: [...theirs.events, ...forced.events], lines: ['Robin takes 2 pebbles.', 'Sam takes a pebble.'], live, truncated: false },
    });
    if (live) {
      await open(start);
      await become(after);
    } else await open(after);
    const seen = new Set([shown()]);
    for (let i = 0; i < 25; i++) {
      await settle(100);
      seen.add(shown());
    }
    expect([...seen]).toEqual(['14', '12', '11']);
    expect(text('[data-caption]')).toBe('Only one move there, so the table played it for you.');
    expect(text('[data-log]')).toContain('Robin takes 2 pebbles.');
  });

  it('a View that never answers does not hold up the match', async () => {
    answers = false;
    await open(missed());
    for (let i = 0; i < 40; i++) await settle(3 * 150);
    expect(shown()).toBe('9');
    expect(props.interactive).toBe(true);
  });

  it('moves that are hidden from me make no steps', async () => {
    const hidden = { ...took(3, 1, 1, 11), events: [] };
    const s = missed(1);
    await open({ ...s, history: () => Promise.resolve([turns[0], hidden, turns[3]]), catchUp: { ...s.catchUp!, events: turns[3]!.events, truncated: true } });
    expect(host.querySelector('[data-catchup]')?.getAttribute('data-catchup')).toBe('1/1');
    await settle(2000);
    await settle(10);
    expect(shown()).toBe('9');
    await become({ ...s, view: pile(8), commitNo: 5, catchUp: { ...s.catchUp!, key: 'run-9', events: [], lines: [] } });
    await settle(10);
    expect(host.querySelector('[data-catchup]')).toBeNull();
    expect(shown()).toBe('8');
  });

  it('a live move needs no history and shows the old position first', async () => {
    const history = vi.fn(() => Promise.resolve([]));
    await open(fakeSession(pebbles.game, pile(14, 1), { partnerHere: true, history }));
    await become(fakeSession(pebbles.game, pile(12), {
      partnerHere: true, commitNo: 1, history,
      catchUp: { key: 'run-2', seat: 1, by: 'm-robin', events: took(1, 1, 2, 14).events, lines: ['Robin takes 2 pebbles.'], live: true, truncated: false } as never,
    }));
    expect(shown()).toBe('14');
    expect(props.playing).toHaveLength(1);
    expect(host.querySelector('[data-catchup]')).toBeNull();
    await settle(200);
    expect(shown()).toBe('12');
    expect(history).not.toHaveBeenCalled();
  });
});

describe('robustness and privacy', () => {
  it('a View that throws once can be put back', async () => {
    let broken = true;
    const noise = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Fragile = (p: ViewProps<Pile, Take, Took>): ReactElement => {
      if (broken) throw new Error('on purpose');
      return <Probe {...p} />;
    };
    await open(fakeSession(pebbles.game, pile(14)), { ...def, View: Fragile });
    expect(host.textContent).toContain("Nothing's gone.");
    broken = false;
    await press('Reload the board');
    expect(shown()).toBe('14');
    noise.mockRestore();
  });

  it('a revealing move is held back until the server has it', async () => {
    const start = shells.game.setup({}, { seed: 'seed', n: 0 }, { firstSeat: 0 } as never);
    const masked = shells.game.viewFor!(start, 0);
    let landed: (r: PlayResult<any>) => void = () => {};
    const play = vi.fn(() => new Promise<PlayResult<any>>((resolve) => { landed = resolve; }));
    const s = fakeSession(shells.game, masked, { game: shells.game.id, play });
    const d: AnyTableDef = { ...shells, bot: undefined };
    await open(s, d);
    await press('Draw a shell');
    expect(document.body.textContent).toContain("Can't be taken back");
    await press(/^Play/);
    const done = shells.game.apply(start, { t: 'draw' }, 0);
    const after = shells.game.viewFor!(done.state, 0);
    const secret = `data-shell="${done.state.hands[0][0]}"`;
    await become({ ...s, busy: true, myTurn: false, toMove: 1, legal: [], commitNo: 1, view: after, justPlayed: { key: 'j1', by: 'me', events: done.events } } as never, d);
    await settle(3000);
    expect(host.innerHTML).not.toContain(secret);
    landed({ ok: true, commitNo: 1 } as PlayResult<any>);
    await become({ ...s, myTurn: false, toMove: 1, legal: [], commitNo: 1, view: after, justPlayed: { key: 'j1', by: 'me', events: done.events } } as never, d);
    await settle(1000);
    expect(host.innerHTML).toContain(secret);
  });

  it('a match between two people starts no worker; the first question for the Tide does', async () => {
    const choose = vi.fn(() => Promise.resolve({ take: 1 }));
    const connect = vi.fn(() => ({ choose, dispose: vi.fn() }));
    const d = { ...def, bot: { ...pebbles.bot!, connect } } as unknown as AnyTableDef;
    await open(fakeSession(pebbles.game, pile(14)), d);
    expect(connect).not.toHaveBeenCalled();
    const { bot } = env.opts.at(-1) as { bot(...a: unknown[]): Promise<unknown> };
    let answer: unknown;
    act(() => void bot(pile(14), 1, 'swell', 's').then((m) => { answer = m; }));
    await settle();
    expect(connect).toHaveBeenCalled();
    expect(answer).toEqual({ take: 1 });
    expect(choose).toHaveBeenCalledTimes(1);
  });

  it('the stake is a label in the row and a whole sentence in the menu', async () => {
    await open(fakeSession(pebbles.game, pile(14), { stake: 'Whoever takes it picks the film tonight' }));
    expect(text('[data-chips]')).toContain('Whoever takes it');
    expect(host.querySelector('[data-chips] button')).toBeNull();
    await press('Game menu');
    await press('Rules and stake');
    await settle(500);
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Whoever takes it picks the film tonight');
    await escape();
  });

  it('hands the feats to the session, always', async () => {
    await open(fakeSession(pebbles.game, pile(14)));
    expect(env.opts.length).toBeGreaterThan(0);
    expect(env.opts.every((o) => (o as { feats: unknown }).feats === pebbles.feats)).toBe(true);
  });
});

describe('the end', () => {
  const over = (over_: Partial<TableSession<any, any, any>> = {}): Fake =>
    fakeSession(pebbles.game, { ...pile(0, 1), taken: [8, 6] }, { phase: 'over', outcome: { kind: 'win', winner: 0, reason: 'last-pebble', margin: 2 }, toMove: null, myTurn: false, commitNo: 9, ...over_ });

  it('a reload shows the card and no celebration', async () => {
    await open(over());
    await settle(700);
    expect(text('[data-headline]')).toContain('Sam');
    expect(host.textContent).toContain('Pebbles taken');
    expect(celebrate).not.toHaveBeenCalled();
    expect(find('Rematch')).toBeDefined();
  });

  it('the last move is shown before the card, and the winner gets confetti', async () => {
    await open(fakeSession(pebbles.game, pile(2), { commitNo: 8 }));
    await become(over({ justPlayed: { key: 'j9', by: 'me', events: took(9, 0, 2, 2).events } as never }));
    expect(host.querySelector('[data-result]')).toBeNull();
    expect(shown()).toBe('2');
    await settle(200);
    await settle(700);
    expect(host.querySelector('[data-result]')).not.toBeNull();
    expect(celebrate).toHaveBeenCalledWith('confetti');
  });

  it('I am on the left of the score sheet too, whichever seat is mine', async () => {
    const seats = [seat(0, { isMe: false }), seat(1, { isMe: true })] as never;
    await open(over({ me: 1, seats, scores: [8, 6], stake: 'Loser cooks!' }));
    await settle(700);
    const cells = (row: string) => [...host.querySelectorAll(`[data-result] ${row} > *`)].map((x) => x.textContent);
    expect(cells('thead tr')).toEqual(['', 'Robin', 'Sam']);
    expect(cells('tbody tr')).toEqual(['Pebbles taken', '6', '8']);
    expect(cells('tfoot tr')).toEqual(['Total', '6', '8']);
    expect(text('[data-result]')).toContain('On the table: Loser cooks!Robin');
  });

  it('Rematch goes to the new match', async () => {
    await open(over({ rematch: () => Promise.resolve({ matchId: 'next-1' }) }));
    await settle(700);
    await press(/^Rematch/);
    expect(env.url).toBe('m=next-1');
  });

  it('a match put away early has no reward line', async () => {
    await open(over({ outcome: null, calledOff: true }));
    await settle(700);
    expect(text('[data-headline]')).toBe('Put away early.');
    expect(host.querySelector('[data-reward]')).toBeNull();
  });
});

describe('Call it', () => {
  let ui: Root;
  beforeEach(() => {
    ui = createRoot(document.createElement('div'));
  });
  afterEach(async () => {
    await press(/^(Play on|Cancel)$/).catch(() => undefined);
    await settle(500);
    act(() => ui.unmount());
  });
  const played = (each: number) => Array.from({ length: each * 2 }, (_, i) => took(i + 1, (i % 2) as 0 | 1, 1, 40 - i));
  const callIt = async (each: number): Promise<Fake> => {
    act(() => ui.render(<UiRoot />)); // the app's own host draws the question
    const s = fakeSession(pebbles.game, pile(9), { commitNo: each * 2, history: () => Promise.resolve(played(each)) });
    await open(s);
    await press('Game menu');
    await press('Call it');
    await settle(500);
    return s;
  };
  const floor = catalogEntry(pebbles.game.id).minCommitsEach;

  it('says a young match is only put away', async () => {
    const s = await callIt(floor - 1);
    expect(document.body.textContent).toContain('this one just gets put away');
    expect(s.calls).not.toContain('resign');
  });

  it('says who takes it once the match counts, and waits for the yes', async () => {
    const s = await callIt(floor);
    expect(document.body.textContent).toContain('This one goes to Robin.');
    const yes = [...document.querySelectorAll<HTMLElement>('[role="alertdialog"] button, [role="dialog"] button')].find((b) => b.textContent === 'Call it');
    act(() => yes?.click());
    await settle(1000);
    expect(s.calls).toContain('resign');
  });
});

describe('lobby and new match', () => {
  const match = (over: Partial<MatchSummary>): MatchSummary =>
    ({ matchId: 'x', game: 'g', mode: 'partner', status: 'active', myTurn: false, toMove: 1, movedAt: 1, commitNo: 3, players: ['m-sam', 'm-robin'], ...over }) as MatchSummary;

  it('sorts by whose go it is, and a question comes first', async () => {
    env.matches = [
      match({ matchId: 'theirs', commitNo: 1 }), match({ matchId: 'mine-old', myTurn: true, movedAt: 5, commitNo: 4 }), match({ matchId: 'mine-new', myTurn: true, movedAt: 9, commitNo: 5, stake: 'The good blanket until bedtime' }),
      match({ matchId: 'asked', ask: { kind: 'draw', by: 'm-robin' } as never, commitNo: 6 }), match({ matchId: 'shelf', shelvedBy: 'm-sam', commitNo: 7 }),
    ];
    await open(null, def, '');
    const rows = [...host.querySelectorAll('[data-lobby] button')].map((b) => b.textContent ?? '').filter((t) => t.includes('With Robin'));
    expect(rows.map((t) => /(\d) moves? in/.exec(t)?.[1])).toEqual(['6', '5', '4', '1']);
    expect(rows[0]).toContain('Robin has a question for you');
    expect(rows[1]).toContain('For: ');
    expect(host.textContent).toContain('1 on the Back Shelf');
    await press('Play your go');
    expect(env.url).toBe('m=asked');
  });

  it('two taps make a match, and only the last choice is remembered', async () => {
    await open(null, { ...def, bot: pebbles.bot }, '');
    await press('New game');
    await press('Set the table');
    expect(env.created).toEqual([{ mode: 'partner', rules: { pile: 14, most: 3, quiet: false }, presetId: 'classic' }]);
    expect(env.url).toBe('m=new-1');
    expect(env.settings).toEqual([['table-shell-kit.last', { [pebbles.game.id]: { mode: 'partner' } }]]);
  });

  it("shows core's own sentence when a match cannot be made", async () => {
    env.create = Promise.reject(new TableError('unavailable', 'Six games are open already.'));
    (env.create as Promise<unknown>).catch(() => {});
    await open(null, def, 'new=1');
    await press('Set the table');
    expect(document.querySelector('[role="alert"]')?.textContent).toBe('Six games are open already.');
    expect(env.url).toBe('');
  });

  it('a stake can be borrowed: the same idea all day, another one on request', async () => {
    await open(null, def, 'new=1');
    await press('Add a friendly stake');
    const idea = (): string => find(/^Use this idea/)!.getAttribute('aria-label')!.replace('Use this idea: ', '');
    const first = idea();
    expect(STAKE_IDEAS).toContain(first);
    await press('Another idea');
    expect(idea()).not.toBe(first);
    expect(STAKE_IDEAS.indexOf(idea())).toBe((STAKE_IDEAS.indexOf(first) + 1) % STAKE_IDEAS.length);
    const second = idea();
    await press(/^Use this idea/);
    await press('Set the table');
    expect(env.created).toEqual([expect.objectContaining({ stake: second })]);
  });

  it('Our Rules says who saved them', async () => {
    env.ours = { saved: true, name: 'Sofa rules', updatedBy: 'm-robin', updatedAt: Date.now() - 1000 };
    await open(null, def, '');
    await press(/^Our Rules/);
    expect(text('[data-saved-by]')).toBe('Robin saved these just now.');
  });

  it('with six games open only practice can start', async () => {
    env.matches = Array.from({ length: 6 }, (_, i) => match({ matchId: `m${i}` }));
    await open(null, { ...def, bot: pebbles.bot }, 'new=1');
    expect(find(/^With Robin.*One move/)?.hasAttribute('disabled')).toBe(true);
    expect(find('Start practice')).toBeDefined();
  });

  it('before pairing: practice, and an invitation', async () => {
    env.partner = null;
    await open(null, { ...def, bot: pebbles.bot }, 'new=1');
    expect(find('Start practice')).toBeDefined();
    expect(document.body.textContent).toContain('Playing together takes two');
  });

  it('practice starts from the lobby without leaving the phone', async () => {
    const s = solo({ restart: vi.fn(() => { env.solo = { ...s, empty: false }; }) });
    env.solo = s;
    await open(null, { ...def, bot: pebbles.bot }, '');
    await press('Start');
    expect(s.restart).toHaveBeenCalledWith(expect.objectContaining({ mode: 'solo', botLevel: 'swell' }));
    expect(env.url).toBe('m=practice');
    expect(env.created).toEqual([]);
  });

  it('a link to an empty practice slot opens the sheet on practice', async () => {
    await open(null, { ...def, bot: pebbles.bot }, 'm=practice');
    expect(env.url).toBe('');
    expect(find('Start practice')).toBeDefined();
  });
});

it('makes no sound of its own for a game that has its own', async () => {
  const s = fakeSession(pebbles.game, pile(14), { partnerHere: true, play: () => Promise.resolve({ ok: true, commitNo: 1 } as PlayResult<any>) });
  await open(s, { ...def, layout: { ...def.layout, ownSounds: true } });
  act(() => props.propose({ take: 2 }));
  await settle(10);
  expect(sfx.play).not.toHaveBeenCalledWith('place');
});

describe('a low screen', () => {
  /** Lays the column out as a browser would: the View gets what the chips (24 px) and the caption strip (28 px) leave. */
  async function heights(total: number, minViewPx: number): Promise<number[]> {
    let tell: (h: number) => void = () => {};
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb: (entries: unknown[]) => void) {
        tell = (height) => cb([{ contentRect: { height } }]);
      }
      observe(): void {}
      disconnect(): void {}
    });
    act(() => root.render(
      <TableShell session={fakeSession(pebbles.game, pile(14))} title="Pebbles" chips={['Classic']} caption="Hello" minViewPx={minViewPx}>x</TableShell>,
    ));
    const view = host.querySelector('[data-table-view]')!;
    const seen: number[] = [];
    for (let i = 0; i < 12; i++) {
      const strip = host.querySelector('[data-caption]')!.parentElement!;
      const height = total - (host.querySelector('[data-chips]') ? 24 : 0) - (strip.parentElement === view.parentElement ? 0 : 28);
      if (seen.at(-1) === height) break;
      seen.push(height);
      act(() => tell(height));
      await settle();
    }
    vi.unstubAllGlobals();
    return seen;
  }
  it('gives way once and then stands still, at every height', async () => {
    for (let total = 380; total <= 500; total += 4) {
      const seen = await heights(total, 432);
      expect(seen.length, `${total} px: ${seen.join(', ')}`).toBeLessThan(6);
      act(() => root.render(null));
    }
    // 432 - 28 = 404 px is the case where the caption used to jump in and out for ever
    expect((await heights(432, 432)).at(-1)).toBe(432);
  });
});
