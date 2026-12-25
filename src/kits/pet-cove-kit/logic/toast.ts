// What a care toast says (spec 6.4, 8). Everything that happened gets its line; without events, one light line. Pure.
import { LOW_TIDE, TOAST_LINES, fill } from '../content/copy';
import type { ToastLineKey } from '../content/copy';
import type { CareResult } from '../types';
import { COVE } from '../constants';
import { pickBy } from './seed';

export interface ToastText {
  /** most notable first, at most three */
  lines: string[];
  /** the one sound (and burst) this toast makes */
  moment: 'stage' | 'pearl' | 'coin' | 'warmth' | 'quiet';
  /** Warmth is not in the lines yet, so it gets a chip */
  warmthChip: boolean;
}

export function toastText(r: CareResult, name: string, stageName: string | undefined): ToastText {
  const say = (key: ToastLineKey): string =>
    fill(pickBy(TOAST_LINES[key], `${r.entry.id}|${key}`), { n: r.warmthGained, name, stage: stageName });

  const events: string[] = [];
  if (r.stageUp && stageName) events.push(say('stageUp'));
  if (r.pearlHalf === 'completed') events.push(say('pearlCompleted'));
  if (r.tidePool.tierReached) events.push(say(`tier${r.tidePool.tierReached}`));
  if (r.pearlHalf === 'set') events.push(say('pearlSet'));
  if (r.overflow > 0) events.push(say('overflow'));

  let light: string;
  let named = false;
  if (r.entry.refId === 'squeeze') light = r.warmthGained > 0 ? LOW_TIDE.squeezed : LOW_TIDE.squeezeAgain;
  else if (r.entry.together) light = say('together');
  else if (r.gentle) light = say('gentle');
  else if (r.entry.tiny) light = say('tiny');
  else {
    light = say(r.warmthGained <= COVE.warmthRepeat ? 'warmthRepeat' : 'warmth');
    named = true;
  }
  const lines = events.length ? events.slice(0, 3) : [light];
  const moment = r.stageUp ? 'stage' : r.pearlHalf === 'completed' ? 'pearl' : r.shells > 0 ? 'coin' : r.warmthGained > 0 ? 'warmth' : 'quiet';
  return { lines, moment, warmthChip: r.warmthGained > 0 && (events.length > 0 || !named) };
}
