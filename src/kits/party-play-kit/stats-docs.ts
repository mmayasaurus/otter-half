// The kit's own counters: party-play-kit.stats/<moduleId | '_party'> (spec 4.11 step 10, 5.6).
import { useMemo } from 'react';
import { COLL } from './config';
import { getPorts } from './ports';
import type { BatchOp } from './ports';
import type { Runtime } from './runtime';
import { PartyError } from './types';
import type { MemberId, ModuleId, PartyStats, StatsDoc } from './types';

const KEY_RE = /^[a-z][A-Za-z0-9]{0,31}$/;
const DOTTED_RE = /^party\.[a-z0-9-]+\.([a-z][A-Za-z0-9]{0,31})$/;

/** Counter keys are short; the older 'party.<game>.<key>' spelling is read as '<key>'. Rejects anything else. */
export function cleanCounters(map: Record<string, number> | undefined, what: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [raw, value] of Object.entries(map ?? {})) {
    const key = raw.match(DOTTED_RE)?.[1] ?? raw;
    if (!KEY_RE.test(key)) throw new PartyError('invalid', `${what} key "${raw}"`);
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new PartyError('invalid', `${what} "${raw}" is not a number`);
    out[key] = value;
  }
  return out;
}

/** Add to my counters and raise my bests, in one write. */
export async function bumpStats(rt: Runtime, id: ModuleId | '_party', add: Record<string, number>,
  bests: Record<string, number> = {}): Promise<void> {
  const { ports, me } = rt;
  const ops: BatchOp[] = Object.entries(add).filter(([, by]) => by !== 0)
    .map(([key, by]) => ({ op: 'inc', coll: COLL.stats, id, field: `n.${me}.${key}`, by }));
  const mine = ports.docs.get<StatsDoc>(COLL.stats, id)?.data?.b?.[me] ?? {};
  const better = Object.fromEntries(Object.entries(bests).filter(([key, v]) => mine[key] === undefined || v > mine[key]));
  if (Object.keys(better).length) ops.push({ op: 'merge', coll: COLL.stats, id, patch: { b: { [me]: better } } });
  if (ops.length) await ports.docs.batch(ops);
}

export function combineStats(doc: StatsDoc | undefined, me: MemberId | null, partner: MemberId | null): PartyStats {
  const of = (map: Record<string, Record<string, number>> | undefined, m: MemberId | null) => ({ ...(m ? map?.[m] : undefined) });
  const mine = of(doc?.n, me);
  const theirs = of(doc?.n, partner);
  const sum: Record<string, number> = {};
  const max: Record<string, number> = {};
  for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    sum[key] = (mine[key] ?? 0) + (theirs[key] ?? 0);
    max[key] = Math.max(mine[key] ?? 0, theirs[key] ?? 0);
  }
  const best: Record<string, number> = of(doc?.b, me);
  for (const [key, v] of Object.entries(of(doc?.b, partner))) best[key] = Math.max(best[key] ?? v, v);
  return { me: mine, partner: theirs, sum, max, best };
}

export function usePartyStats(moduleId: ModuleId | '_party'): PartyStats {
  const ports = getPorts();
  const { me, partner } = ports.hooks.useIdentity();
  const { doc } = ports.hooks.useDoc<StatsDoc>(COLL.stats, moduleId);
  return useMemo(() => combineStats(doc?.data, me, partner), [doc, me, partner]);
}
