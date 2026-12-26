// @vitest-environment happy-dom
// Which sentence the Good Tides card says in each state (spec 3.1), and that none of them tells on anybody.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SEAL_MS, currentRound, nextOpening, pickRound } from '../logic/rounds';
import { weekdayOf } from '../logic/weeks';
import type { SetRow, Weekday } from '../types';
import type { TideDay, Who } from '../store';
import { weekdayName } from './words';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-23'; // a Wednesday
const NOW = new Date(2026, 11, 23, 14, 5).getTime();
const state = vi.hoisted(() => ({ mine: [] as unknown[], theirs: [] as unknown[], day: undefined as unknown, seen: '' }));

vi.mock('@/core/sdk', () => ({ now: () => NOW }));
vi.mock('@/core/services', () => ({ useToday: () => TODAY }));
vi.mock('@/core/nav', () => ({ useNav: () => ({ go: vi.fn() }) }));
vi.mock('../store', () => ({
  useSeenRound: () => [state.seen, vi.fn()],
  useOpenRound: () => {
    const [mine, theirs] = [state.mine as SetRow[], state.theirs as SetRow[]];
    const day = state.day as Weekday | null | undefined;
    const tide: TideDay = { day, T: day ?? 0, off: day === null, loading: false };
    return { sets: { mine, theirs }, tide, loading: false, pick: pickRound({ today: TODAY, T: tide.T, off: tide.off, mine: mine.map((m) => m.round), theirs: theirs.map((t) => t.round) }) };
  },
}));
const { TideCard } = await import('./TideCard');

const ROUND = currentRound(TODAY, 0);
const row = (by: string, more: Partial<SetRow>): SetRow => ({ id: `${ROUND}.${by}`, round: ROUND, mode: 'sealed', at: NOW - 60_000, open: false, locked: false, pending: false, by, set: null, ...more });
const member = (id: string, name: string) => ({ id, name }) as unknown as Who['me'];
const pair: Who = { me: member('a', 'Avery'), partner: member('b', 'Blake') };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  Object.assign(state, { mine: [], theirs: [], day: 0, seen: '' });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
async function says(who: Who = pair): Promise<{ text: string; buttons: string[] }> {
  await act(async () => root.render(<TideCard who={who} />));
  return { text: (host.querySelector('.oh-row__title') ?? host.querySelector('.font-bold'))?.textContent ?? '', buttons: [...host.querySelectorAll('button')].map((b) => b.textContent ?? '') };
}

it('invites once, then says that a set is open', async () => {
  state.day = undefined;
  expect(await says()).toEqual({ text: 'Once a week: three good things, one of them about Blake.', buttons: ['Start'] });
  state.day = 0;
  expect(await says()).toEqual({ text: 'Your three good tides are open.', buttons: ['Write them'] });
});
it('names nobody when nobody has joined', async () => {
  state.day = undefined;
  expect((await says({ ...pair, partner: null })).text).toBe('Once a week: three good things, one of them about someone who was good to you.');
});
it('answers a set of my partner’s, sealed or open, also without a day of my own', async () => {
  for (const day of [undefined, 0, null]) {
    state.day = day;
    state.theirs = [row('b', { locked: true })];
    expect(await says()).toEqual({ text: 'Blake has set out three good tides. Yours open both.', buttons: ['Write mine'] });
    state.theirs = [row('b', { open: true })];
    expect(await says()).toEqual({ text: 'Blake’s three good tides are open.', buttons: ['Read', 'Add mine'] });
  }
});
it('says until when mine are tucked in, and never a time that has passed', async () => {
  state.mine = [row('a', {})];
  expect((await says()).text).toMatch(/^Yours are tucked in the reeds until .*2.*04.* tomorrow, or sooner\.$/i);
  state.mine = [row('a', { at: NOW - SEAL_MS - 1 })];
  expect((await says()).text).toBe('Yours open as soon as this phone is online.');
});
it('calls me to a reveal I have not seen, once', async () => {
  state.mine = [row('a', { open: true })];
  state.theirs = [row('b', { open: true })];
  expect(await says()).toEqual({ text: 'Both sets are open.', buttons: ['Look'] });
  state.seen = ROUND;
  expect((await says()).text).toBe(`Next one opens ${weekdayName(weekdayOf(nextOpening({ today: TODAY, T: 0, mine: [ROUND] })))}.`);
});
it('says the same after a set that opened alone, one kept for me, and one that was taken back', async () => {
  const lines = new Set<string>();
  for (const mine of [row('a', { open: true }), row('a', { mode: 'own' })]) {
    state.mine = [mine];
    lines.add((await says()).text);
  }
  expect([...lines]).toEqual(['Next one opens Sunday.']);
});
