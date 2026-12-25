// A whole Raft without a server for the demo page and the component tests: the kit's hooks and components run
// unchanged on testing/fakeDb.ts. Not part of the public API.
import { useMemo, useState, type ReactNode } from 'react';
import type { Member } from '@/core/sdk';
import { DEFAULT_OTTER_LOOK, otterLookFrom } from '@/core/ui';
import { DAY_MS } from '../constants';
import { RuntimeContext, type Runtime } from '../runtime';
import { heatCapOf } from '../store/consent';
import type { Heat } from '../types';
import { FakeRaft, type FakePhone } from './fakeDb';

export const ROBIN: Member = { id: 'm-robin', name: 'Robin', color: '#2a9d8f', otter: DEFAULT_OTTER_LOOK, joinedAt: 1 };
export const SAGE: Member = { id: 'm-sage', name: 'Sage', color: '#b0603a', otter: otterLookFrom('sage'), joinedAt: 2 };

type Switches = { warm: boolean; hot: boolean };

/** One Raft in memory: a phone each, switches, and a record of what was celebrated. */
export class PretendRaft {
  readonly raft = new FakeRaft();
  readonly phones: Record<string, FakePhone> = { [ROBIN.id]: this.raft.phone(ROBIN.id), [SAGE.id]: this.raft.phone(SAGE.id) };
  switches: Record<string, Switches> = { [ROBIN.id]: { warm: false, hot: false }, [SAGE.id]: { warm: false, hot: false } };
  readonly tides: string[] = [];
  readonly opened: string[] = [];
  readonly space: { id: string; createdAt: number };
  bondLevel = 3;
  private ids = 0;
  private watchers = new Set<() => void>();

  constructor(ageDays = 40) { this.space = { id: 'pretend', createdAt: Date.now() - ageDays * DAY_MS }; }

  readonly newId = (): string => `bottle${++this.ids}`;
  readonly now = (): number => Date.now();
  readonly tideDone = (def: { id: string }, cycle: number): void => { this.tides.push(`${def.id}:${cycle}`); };
  readonly openComfort = (): void => { this.opened.push('comfort'); };

  heatCap(): Heat {
    const both = (tier: keyof Switches) => Object.values(this.switches).every((s) => s[tier]);
    return heatCapOf(both('warm'), both('hot'));
  }
  set(member: string, tier: 'warm' | 'hot', on: boolean): void {
    this.switches = { ...this.switches, [member]: { ...this.switches[member], [tier]: on } };
    for (const cb of [...this.watchers]) cb();
  }
  watch(cb: () => void): () => void {
    this.watchers.add(cb);
    return () => { this.watchers.delete(cb); };
  }
}

/** Everything inside runs as `me` on the pretend Raft. */
export function AsMember({ raft, me, alone = false, children }: { raft: PretendRaft; me: Member; alone?: boolean; children: ReactNode }) {
  const [, redraw] = useState(0);
  useMemo(() => raft.watch(() => redraw((n) => n + 1)), [raft]);
  const mine = raft.switches[me.id];
  const heatCap = raft.heatCap();
  const runtime = useMemo((): Runtime => ({
    db: raft.phones[me.id], now: raft.now, newId: raft.newId, online: true, space: raft.space, me,
    partner: alone ? null : me.id === ROBIN.id ? SAGE : ROBIN, bondLevel: raft.bondLevel,
    consent: { mine, heatCap, loading: false, set: async (tier, on) => raft.set(me.id, tier, on) },
    tideDone: raft.tideDone, openComfort: raft.openComfort,
  }), [raft, me, alone, mine, heatCap]);
  return <RuntimeContext value={runtime}>{children}</RuntimeContext>;
}
