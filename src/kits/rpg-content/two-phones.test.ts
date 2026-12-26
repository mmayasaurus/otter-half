import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentIndex } from '@/kits/rpg-engine';

/** A phone: its own module registry, so nothing in memory is shared. Everything between the two goes through JSON. */
async function phone() {
  vi.resetModules();
  const kit = await import('./index');
  const engine = await import('@/kits/rpg-engine');
  const { gateParty, baselinePlans } = await import('./testing');
  const index = await kit.loadIndex(['fx0']);
  return { kit, engine, index, gateParty, baselinePlans, core: await kit.loadCore(), fx0: await kit.loadChapter('fx0') };
}
const wire = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
let a: Awaited<ReturnType<typeof phone>>;
let b: Awaited<ReturnType<typeof phone>>;
beforeEach(async () => {
  a = await phone();
  b = await phone();
});

describe('two phones', () => {
  it('hold the same content without having shared it', () => {
    expect(a.core).not.toBe(b.core);
    expect(a.kit.fingerprint(a.core, 'all')).toBe(b.kit.fingerprint(b.core, 'all'));
    expect(a.kit.fingerprint(a.fx0, 'all')).toBe(b.kit.fingerprint(b.fx0, 'all'));
    for (const tier of [1, 2, 3] as const)
      expect(a.kit.offerKnacks(a.index, 'rigger', 'whipcord', tier, 'camp-1')).toEqual(b.kit.offerKnacks(b.index, 'whipcord', 'rigger', tier, 'camp-1'));
  });
  it('resolve the same untangling, round by round, from what was written', () => {
    const party = a.gateParty(a.index, 1, 'breakwater', 'lightkeeper');
    let mine = a.engine.startBattle(a.index.encounter('fx0-two-threads'), party, a.index, 'run-1');
    let rounds = 0;
    while (!mine.outcome) {
      const written = wire({ state: mine, plans: a.baselinePlans(mine, a.index, 'run-1') });
      const here = a.engine.resolveRound(mine, written.plans, a.index, 'run-1');
      const there = b.engine.resolveRound(written.state, written.plans, b.index, 'run-1');
      expect(b.engine.stateHash(there.state)).toBe(a.engine.stateHash(here.state));
      expect(wire(there.events)).toEqual(wire(here.events));
      sameNames(a.index, b.index, here.events);
      mine = here.state;
      expect(++rounds).toBeLessThan(40);
    }
    expect(mine.outcome).toBe('settled');
  });
});

/** Every id in the events means the same thing on both phones. */
function sameNames(x: ContentIndex, y: ContentIndex, events: unknown) {
  const ids = new Set(JSON.stringify(events).match(/"[a-z0-9]+(?:-[a-z0-9]+)*"/g)?.map((s) => s.slice(1, -1)));
  let named = 0;
  for (const kind of ['skill', 'move', 'status', 'mark', 'looseEnd', 'keep'] as const) for (const id of ids) {
    const name = x.get<{ name: string }>(kind, id)?.name;
    expect(y.get<{ name: string }>(kind, id)?.name).toBe(name);
    if (name) named++;
  }
  expect(named).toBeGreaterThan(0);
}
