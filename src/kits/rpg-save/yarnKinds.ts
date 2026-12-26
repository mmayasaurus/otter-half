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
  { kind: 'run.regroup', data: ['defId', 'runId', 'fray'] },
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

/** Run kinds the Yarn keeps a line for. Traders and caches come and go without one. */
export const YARN_RUN_KINDS: ReadonlySet<string> = new Set(['untangle', 'knotty', 'snarl', 'scene', 'camp', 'tieup']);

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
