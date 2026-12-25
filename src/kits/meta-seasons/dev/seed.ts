// The demo's little world: an in-memory Raft in one of several states, with fake neighbours behind the ports.
import type { Member } from '@/core/sdk';
import { OTTER_FURS, otterLookFrom } from '@/core/ui';
import { addDays } from '../calendar/dates';
import { COLL, pathClaimId, raftAnswerId, raftSealKey, RAFT_DOC, stepsColl } from '../docs';
import { PATHS } from '../content/paths';
import { resetAlmanacPorts, setAlmanacPorts } from '../ports';
import { createRunner } from '../runner';
import { almanacCore, subscribeAlmanac, swapAlmanacData } from '../store';
import type { ChartDayIn, DayKey } from '../types';
import { memoryServer, type MemoryPhone, type MemoryServer } from './memory';

export const STATES = ['new', 'locked', 'walking', 'tide', 'yours', 'glow', 'walked', 'solo'] as const;
export type DemoState = (typeof STATES)[number];
export const isState = (v: string | null): v is DemoState => STATES.includes(v as DemoState);

const DAY: Record<DemoState, DayKey> = {
  new: '2027-01-04', locked: '2027-01-04', walking: '2027-01-14', tide: '2027-01-09', yours: '2027-02-14', glow: '2027-08-14', walked: '2027-04-20', solo: '2027-01-04',
};
const at = (day: DayKey, hour = 12) => Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);

const member = (id: string, name: string, color: string, fur: number, joined: DayKey): Member => ({
  id, name, color, otter: { ...otterLookFrom(name), fur: OTTER_FURS[fur].fur, belly: OTTER_FURS[fur].belly }, joinedAt: at(joined),
});
const JUNO = member('juno', 'Juno', '#2f7f8f', 0, '2026-06-05');
const WREN = member('wren', 'Wren', '#c2553d', 2, '2026-06-08');

export interface DemoWorld { state: DemoState; me: 'juno' | 'wren'; day: DayKey; server: MemoryServer; phone: MemoryPhone; stamp(both: boolean, hold: boolean): void; stop(): void }

async function fill(server: MemoryServer, state: DemoState): Promise<void> {
  const day = DAY[state];
  const juno = server.phone('juno');
  const wren = state === 'solo' ? juno : server.phone('wren');
  const steps = async (pathId: string, n: number) => {
    for (let i = 0; i < n; i++) {
      const d = addDays(day, -Math.floor((n - i - 1) / 3) - 1);
      await juno.set(stepsColl(pathId), `${d}.${['s1', 's2', 'hold'][i % 3]}`, { day: d, slot: 's1', at: at(d) });
    }
  };
  const open = async (pathId: string, ns: number[], by: MemoryPhone, who: string, when = at(day, 8)) => {
    for (const n of ns) {
      const { key, reward } = PATHS.find((p) => p.id === pathId)!.steps[n - 1];
      await by.set(COLL.claims, pathClaimId(pathId, n), {
        kind: 'path', pathId, n, ...(key ? { key } : null), ...(reward.itemRef ? { itemRef: reward.itemRef } : null), by: who, at: when, settled: true,
      });
    }
  };
  const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  if (state === 'new') return;
  await juno.merge(COLL.settings, RAFT_DOC, { hemisphere: 'north', names: 'nature', confirmedAt: at(day), confirmedBy: 'juno', guess: { juno: 'north', wren: 'north' } });
  if (state === 'locked' || state === 'solo') return;

  if (state !== 'walked') {
    await juno.set(COLL.yourdays, 'anniversary', { label: 'Our anniversary', month: 2, day: 14, year: 2021, kind: 'anniversary', honours: 'both' });
    await juno.set(COLL.yourdays, 'wren', { label: 'Wren\'s birthday', month: 1, day: 19, kind: 'birthday', honours: 'wren' });
    await wren.set(COLL.yourdays, 'first', { label: 'First date', month: 6, day: 3, year: 2020, kind: 'custom', honours: 'both' });
  }
  const answer = async (n: number, by: MemoryPhone, who: string, text: string) =>
    by.set(COLL.raftday, raftAnswerId(n, who), { n, text, at: at(day) }, { sealed: raftSealKey(n) });
  await answer(5, juno, 'juno', 'The night the power went and we ate all the ice cream so it would not be wasted.');
  await answer(5, wren, 'wren', 'You, singing the wrong words at the top of your voice in the car.');
  await answer(6, juno, 'juno', 'A tiny kitchen with a window that faces the morning.');
  await answer(7, wren, 'wren', 'That you still leave the last bite for me.');

  if (state === 'walked') {
    for (const p of PATHS) {
      await steps(p.id, 28);
      await open(p.id, p.id === 'greenwater' ? upTo(26) : upTo(28), juno, 'juno', at('2027-03-01'));
    }
    return;
  }
  await steps('greenwater', 9);
  await open('greenwater', upTo(7), juno, 'juno', at('2026-12-20'));
  await steps('frostglass', state === 'yours' ? 28 : 11);
  await open('frostglass', upTo(state === 'yours' ? 23 : 6), juno, 'juno', at('2026-12-28'));
  if (state !== 'yours') await open('frostglass', [7, 9], wren, 'wren');
  await juno.merge(COLL.mine, 'juno', { claimsSeenAt: at('2026-12-28') }, { private: true });
}

/** Builds the world, puts it behind every screen, and runs the runtime's work on it. */
export async function loadDemo(state: DemoState, me: 'juno' | 'wren' = 'juno'): Promise<DemoWorld> {
  const day = DAY[state];
  const server = memoryServer({ members: state === 'solo' ? [JUNO] : [JUNO, WREN], createdAt: at('2026-06-05'), now: at(day) });
  await fill(server, state);
  const phone = server.phone(me);
  const chart: ChartDayIn[] = state === 'tide' ? [{ day: '2027-01-08', stamps: 2, held: false }] : [];
  const closed = state === 'new' || state === 'locked' || state === 'solo';
  resetAlmanacPorts();
  setAlmanacPorts({
    now: () => at(day), localDay: (_m, ms) => (ms === undefined ? day : new Date(ms).toISOString().slice(0, 10)), chart: () => chart,
    unlock: () => (closed ? { open: false, opensOn: at('2027-01-12'), rule: { level: 9, day: 18 } } : { open: true, openedAt: at('2026-12-01'), rule: { level: 9, day: 18 } }),
    grant: async () => ({ pending: false }), notify: async () => undefined, resolve: async () => undefined, post: async () => undefined,
    bump: () => undefined, saveCard: async () => undefined, holidaysActive: () => false,
  });
  swapAlmanacData(phone);
  const runner = createRunner(almanacCore());
  await runner.run();
  const unsubscribe = subscribeAlmanac(() => void runner.run());
  return {
    state, me, day, server, phone, stop: unsubscribe,
    stamp(both, hold) {
      const old = chart.findIndex((d) => d.day === day);
      if (old >= 0) chart.splice(old, 1);
      chart.push({ day, stamps: both ? 2 : 1, held: hold });
      almanacCore().touch();
    },
  };
}
