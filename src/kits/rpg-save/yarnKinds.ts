// The Yarn's vocabulary: which kinds exist and which data keys each carries. rpg-engine's YARN_KINDS is the plain list
// of the same ids. Values are short strings or integers: at most 8 keys, strings at most 60 characters.
import type { Id } from '@/kits/rpg-engine';

export const YARN_KINDS: readonly { kind: Id; data: readonly string[] }[] = [
  // written by this kit
  { kind: 'hero.sworn', data: ['name', 'calling'] },
  { kind: 'expedition.set-out', data: ['expeditionId', 'index'] },
  { kind: 'run.untangle', data: ['defId', 'result', 'runId', 'fray', 'rounds', 'splice', 'closest'] },
  { kind: 'run.knotty', data: ['defId', 'result', 'runId', 'fray', 'rounds', 'splice', 'closest'] },
  { kind: 'run.snarl', data: ['defId', 'result', 'runId', 'fray', 'rounds', 'splice', 'closest'] },
  { kind: 'run.scene', data: ['defId', 'result', 'runId', 'fray', 'band', 'pick'] },
  { kind: 'run.camp', data: ['defId', 'result', 'runId', 'fray', 'band', 'pick'] },
  { kind: 'run.tieup', data: ['defId', 'result', 'runId', 'fray', 'band', 'pick'] },
  { kind: 'run.regroup', data: ['defId', 'runId', 'fray', 'rounds', 'closest'] },
  { kind: 'line.tied', data: ['chapterId'] },
  { kind: 'star.named', data: ['chapterId', 'name'] },
  { kind: 'gift.given', data: ['baseId', 'to'] },
  { kind: 'twokey.made', data: ['baseId'] },
  { kind: 'level.up', data: ['to'] },
  // written by features through rpg.say or a grant's yarn option
  { kind: 'errand', data: ['questId', 'title'] },
  { kind: 'fish.first', data: ['fish', 'spot'] },
  { kind: 'galley.page', data: ['recipe'] },
  { kind: 'path.taken', data: ['path'] },
  { kind: 'knack.picked', data: ['knack'] },
  { kind: 'fray.held', data: [] },
  { kind: 'splice.first', data: [] },
  { kind: 'kettle.answered', data: [] },
  { kind: 'waymark.left', data: [] },
  { kind: 'station.built', data: [] },
  { kind: 'errand.back', data: [] },
];

/** Lines that are there to be counted, not told: the Slate asks who stopped at a stall or opened a box. A book may leave them out. */
export const YARN_COUNTED: readonly { kind: Id; data: readonly string[] }[] = [
  { kind: 'run.trader', data: ['defId', 'result', 'runId', 'bought', 'shell'] },
  { kind: 'run.cache', data: ['defId', 'result', 'runId', 'pick'] },
];

/** Run kinds the Yarn keeps a line for. */
export const YARN_RUN_KINDS: ReadonlySet<string> = new Set(['untangle', 'knotty', 'snarl', 'scene', 'camp', 'tieup', 'trader', 'cache']);

/** What a finished run leaves in its line. A sit-down keeps only how far they got; a counted line says nothing of Fray. */
export function runYarnData(
  r: { kind: string; defId: Id; id: string }, o: { result: string; fray: boolean; rounds?: number; yarn?: Record<string, string | number> },
): Record<string, string | number> {
  const base: Record<string, string | number> = { defId: r.defId, runId: r.id, ...(r.kind === 'trader' || r.kind === 'cache' ? {} : { fray: o.fray ? 1 : 0 }) };
  const rounds: Record<string, number> = o.rounds !== undefined ? { rounds: o.rounds } : {};
  if (o.result !== 'regroup') return { ...base, result: o.result, ...rounds, ...o.yarn };
  const far = Object.fromEntries(Object.entries(o.yarn ?? {}).filter(([key]) => key === 'rounds' || key === 'closest'));
  return { ...base, ...rounds, ...far };
}

export const YARN_MAX_KEYS = 8;
export const YARN_MAX_TEXT = 60;

/** Keeps an entry inside its limits: at most 8 keys, strings of at most 60 characters, numbers as integers. */
export function cleanYarnData(data: Record<string, string | number>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(data ?? {}).slice(0, YARN_MAX_KEYS)) {
    if (typeof value === 'number') { if (Number.isFinite(value)) out[key] = Math.trunc(value); }
    else if (typeof value === 'string') out[key] = Array.from(value).slice(0, YARN_MAX_TEXT).join('');
  }
  return out;
}
