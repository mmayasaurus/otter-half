// Small yarns for the tests.
import { setupYarn } from './rules';
import type { Claim, LineDoc, YarnConfig, Yarn } from './types';

export const A = 'mem_a';
export const B = 'mem_b';
export const T0 = 1_760_000_000_000;
export const MIN = 60_000;

export const configOf = (patch: Partial<YarnConfig> = {}): YarnConfig => {
  const length = patch.length ?? 8;
  return {
    v: 1, starter: A, length, vis: 'line', seed: 's1',
    opener: { id: 'yo-0001', text: 'The tide came in early.', genre: 'tall-tale' },
    dice: Array.from({ length: length * 2 }, (_, i) => `yd-${String(i + 1).padStart(4, '0')}`),
    twist: { id: 'yt-0001', text: 'Someone changes their mind.', turn: length / 2 },
    ...patch,
  };
};

/** A yarn with n lines, one minute apart. */
export function yarnOf(n: number, patch: Partial<YarnConfig> = {}, o: { id?: string; at?: number; players?: [string, string]; claims?: Claim[] } = {}): Yarn {
  const config = configOf(patch);
  const players = o.players ?? [A, B];
  const at = o.at ?? T0;
  return {
    id: o.id ?? 'm1', config, players, startedAt: at,
    state: { ...setupYarn(players, config), n, claims: Array.from({ length: n }, (_, i) => o.claims?.[i] ?? 'a'), ats: Array.from({ length: n }, (_, i) => at + (i + 1) * MIN) },
  };
}

export const lineOf = (t: number, patch: Partial<LineDoc> = {}): LineDoc => ({
  m: 'm1', t, by: t % 2 === 1 ? A : B, text: `Line ${t}.`, claim: 'a', at: T0 + t * MIN, ...patch,
});
export const linesOf = (n: number, patch: Record<number, Partial<LineDoc> | null> = {}): Map<number, LineDoc> => (
  new Map(Array.from({ length: n }, (_, i) => i + 1).filter((t) => patch[t] !== null).map((t) => [t, lineOf(t, patch[t] ?? {})])));
