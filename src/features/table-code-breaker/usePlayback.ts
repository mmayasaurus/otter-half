// Plays one commit (spec section 8): my code going under its limpets, my guess being marked, theirs arriving.
import { useState } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import type { Comfort, Seat } from '@/kits/table-core-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import { REACTIONS } from './content';
import { liftMs, playMarks } from './Crack';
import { limitOf } from './rules';
import type { CbEvent, CbState, Code, Row } from './rules';

export type Anim =
  | { kind: 'hide' }
  /** `told`: the last mark has landed. `code`: cracked, and the limpets are going up. */
  | { kind: 'crack'; row: Row; told: boolean; code: Code | null }
  | { kind: 'arrive'; round: number; note: string | null }
  | { kind: 'watch'; row: Row };

const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const pickFor = (lines: readonly string[], n: number): string => lines[n % lines.length]!;

/** What there is to say about a guess that did not crack it; null when nothing stands out. */
export function reaction(row: Row, made: number, slots: number, limit: number): string | null {
  if (row.e === slots || made >= limit) return null;
  if (made === limit - 1) return pickFor(REACTIONS.last, row.n);
  if (row.e + row.n === 0) return pickFor(REACTIONS.none, made);
  if (row.e === 0 && row.n === slots) return pickFor(REACTIONS.shuffled, made);
  if (row.e === slots - 1) return pickFor(REACTIONS.nearly, made);
  return null;
}

export function usePlayback(o: { view: CbState; me: Seat; playing: CbEvent[] | null; onPlayed(): void; speed: Comfort['speed']; say(line: string): void; onFinished(round: number): void }): { anim: Anim | null; pace: number } {
  const { view, me, playing, speed } = o;
  const still = useReducedMotion() || speed === 'off';
  const pace = still ? 0 : 1 / speed;
  const [step, setStep] = useState<{ of: CbEvent[]; anim: Anim } | null>(null);

  usePlayEvents(playing, o.onPlayed, async (events) => {
    const show = (anim: Anim): void => setStep({ of: events, anim });
    for (const e of events) {
      if (e.t === 'set') {
        if (e.seat === me) {
          show({ kind: 'hide' });
          for (let i = 0; i < view.slots; i++) sfx.play('place', { pitch: 1 + i * 0.07, volume: 0.8, delay: (i * 90 * pace) / 1000 });
          haptics.light();
          await rest(still ? 150 : (view.slots * 90 + 340) * pace);
        } else {
          show({ kind: 'arrive', round: e.round, note: e.note });
          sfx.play('slide');
          if (e.note) sfx.play('pop', { delay: (380 * pace) / 1000 });
          await rest(still ? 300 : 950 * pace);
        }
      } else if (e.t === 'guess') {
        const row = e.row ?? e.secret?.row;
        if (!row) continue;
        if (e.seat !== me) {
          show({ kind: 'watch', row });
          sfx.play('notify', { volume: 0.3 });
          await rest(still ? 150 : 700 * pace);
          continue;
        }
        const made = view.rounds[e.round]!.rows[me].length + 1;
        show({ kind: 'crack', row, told: still, code: null });
        await rest(playMarks(row, view.slots, pace));
        const line = reaction(row, made, view.slots, limitOf(view, me));
        if (line) o.say(line);
        if (row.e < view.slots) {
          show({ kind: 'crack', row, told: true, code: null });
          continue;
        }
        show({ kind: 'crack', row, told: true, code: row.c });
        sfx.play('success');
        haptics.success();
        if (made <= 3) celebrate('stars');
        await rest(liftMs(view.slots, false, pace));
      } else if (e.t === 'done') {
        if (e.seat === me) o.onFinished(e.round);
        else await rest(still ? 100 : 350 * pace);
      }
      // the round card and the end of the match open by themselves as soon as the shell shows the new position
    }
  });

  return { anim: playing && step?.of === playing ? step.anim : null, pace };
}
