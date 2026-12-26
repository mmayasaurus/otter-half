// Two phones on one fake server, with fake timers: import what a test needs, everything is new for each test.
import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { AnyTableGame } from '../machine';
import { createMatchOn } from '../matches';
import { MatchSession } from '../session';
import type { NewMatchOptions, SessionOptions, TableMatchDoc } from '../types';
import { FakeServer, pass } from './fakePort';
import type { FakePhone } from './fakePort';
import { ROBIN, SAM, T0 } from './match';

export let server: FakeServer;
export let sam: FakePhone;
export let robin: FakePhone;
export let open: (() => void)[] = [];
export const take = (n: number) => ({ take: n });

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  server = new FakeServer();
  sam = server.phone(SAM);
  robin = server.phone(ROBIN);
  open = [];
});
afterEach(async () => {
  for (const close of open) close();
  await pass(5000);
  vi.useRealTimers();
});

export async function create(game: AnyTableGame, rules: unknown, first: 0 | 1 = 0, more: Partial<NewMatchOptions<unknown>> = {}): Promise<string> {
  const made = createMatchOn(sam, game, { mode: 'partner', rules, first, ...more });
  await pass();
  return (await made).matchId;
}
export async function enter(phone: FakePhone, game: AnyTableGame, id: string, opts?: SessionOptions<any, any, any>): Promise<MatchSession & { leave(): void }> {
  const s = new MatchSession(phone, game, id, opts) as MatchSession & { leave(): void };
  s.leave = s.mount();
  open.push(s.leave);
  await pass(20);
  return s;
}
export const see = (s: MatchSession) => s.getSnapshot();
/** Starts something and lets time pass until it is done. */
export async function run<T>(p: Promise<T>, ms = 100): Promise<T> {
  await pass(ms);
  return p;
}
export const inbox = (who: string) => [...server.inbox.values()].filter((n) => n.to === who);
export const docOf = (game: AnyTableGame, id: string) => server.doc<TableMatchDoc>(`${game.id}.matches`, id)!;

/** Plays alternately until the pile is empty; both sessions must be open. */
export async function playOut(a: MatchSession, b: MatchSession, moves: number[]): Promise<void> {
  for (const [i, n] of moves.entries()) {
    const s = i % 2 ? b : a;
    see(s).markSeen();
    const r = await run(see(s).play(take(n)));
    expect(r).toMatchObject({ ok: true });
  }
}
