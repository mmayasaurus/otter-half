// The splash registry: rules plus picture. Adding a splash is one rules file, one picture and one line here.
import { RULES } from '../logic/splashes';
import type { SplashDef, SplashId, SplashPlay } from '../logic/types';
import { HeaveHoPlay } from './HeaveHoPlay';
import { NumberNibblesPlay } from './NumberNibblesPlay';
import { QuickPawsPlay } from './QuickPawsPlay';
import { ShellCountPlay } from './ShellCountPlay';
import { ThumbTypePlay } from './ThumbTypePlay';
import { TideOrderPlay } from './TideOrderPlay';

// A picture is only ever handed the prompt and state its own rules made, which the types cannot see from here.
const PLAYS = {
  'quick-paws': QuickPawsPlay, 'heave-ho': HeaveHoPlay, 'number-nibbles': NumberNibblesPlay,
  'shell-count': ShellCountPlay, 'thumb-type': ThumbTypePlay, 'tide-order': TideOrderPlay,
} as unknown as Readonly<Record<SplashId, SplashPlay>>;

export const SPLASHES: readonly SplashDef[] = RULES.map((rules) => ({ ...rules, Play: PLAYS[rules.id] }));

const BY_ID = new Map(SPLASHES.map((s) => [s.id, s]));
export function splashOf(id: SplashId): SplashDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`no such splash: ${id}`);
  return def;
}
