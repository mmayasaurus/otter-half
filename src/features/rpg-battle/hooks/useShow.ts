// Everything a playback needs: its timetable, the clock, the board at this moment, what is said, and the sounds.
import { useEffect, useMemo, useRef } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { usePref } from '@/core/prefs';
import type { BattleState, ContentIndex, Id } from '@/kits/rpg-engine';
import { rpgHaptics, rpgSfx, sfxForEvent } from '@/kits/rpg-ui';
import { beatAt, markersOf, type Beat } from '../logic/beat';
import { buildCues, withLines, type Cue } from '../logic/director';
import { framesOf } from '../logic/rewind';
import { splitRounds, tallyRound } from '../logic/reveal';
import { missedAt } from '../logic/splice';
import type { ExchangeView, Seat } from '../logic/types';
import { lineOf } from '../parts/LogSheet';
import { DIGESTS, pickLine, say, T } from '../strings';
import { usePlayer, type PlayerView } from './usePlayer';

/** C, D, E, G, A and on: several cash-ins in one round play a small tune. */
const TUNE = [0, 2, 4, 7, 9, 12];
function sound(cue: Cue, cashes: number, me: Seat): void {
  const e = cue.event;
  if (e.t === 'mark' && e.op === 'cash') return; // its hit has already said so
  if (e.t === 'hit' && e.cashed) {
    if (cashes === 0) rpgSfx.cash();
    else sfx.play('match', { pitch: 2 ** ((TUNE[Math.min(cashes, TUNE.length - 1)]!) / 12), volume: 0.7 });
    rpgHaptics.cash();
  } else if (e.t === 'splice') {
    rpgSfx.splice();
    rpgHaptics.splice();
  } else if (e.t === 'stagger') {
    sfx.play('slide');
    haptics.medium();
  } else if (e.t === 'frazzle') {
    sfx.tone(330, 0.12, { type: 'triangle', volume: 0.2 });
    sfx.tone(247, 0.2, { type: 'triangle', volume: 0.2, delay: 0.13 });
  } else if (e.t === 'rally') {
    sfx.play('pop');
    if (e.uid === me) haptics.light();
  } else if (e.t === 'steady') sfx.play('coin', { volume: 0.25, pitch: 1.3 });
  else if (e.t === 'round' && cue.dur > 0) sfx.play('flip', { volume: 0.5 });
  else {
    const name = sfxForEvent(e);
    if (name && name !== 'reveal') rpgSfx[name]();
  }
}

export interface ShowView {
  player: PlayerView; frame: BattleState | null; beat: Beat | null; round: number; lines: { key: string; text: string }[]; digest: string[];
  speed: 1 | 2; setSpeed(s: 1 | 2): void; calm: boolean;
}

export function useShow(o: {
  x: ExchangeView | null; on: boolean; firstSplice: Id | null | undefined; c: ContentIndex; seedKey: string; me: Seat; names: Record<string, string>;
  basics: Record<string, string>; temps: Record<Seat, readonly [Id, Id]> | null;
}): ShowView {
  const { x, on, firstSplice, c, seedKey, me, names, basics, temps } = o;
  const calm = useReducedMotion();
  const [stored, setSpeed] = usePref<number>('rpg-battle.speed', 1);
  const speed = stored === 2 ? 2 : 1;
  const waiting = firstSplice === undefined;
  const table = useMemo(() => {
    if (!x || waiting) return null;
    const plain = buildCues(x.events, { reduced: calm, speed, firstSplice: firstSplice !== null });
    return temps ? withLines(plain, x.start, c, seedKey, temps, (text, uid) => text.replaceAll('{partner}', names[uid === 'a' ? 'b' : 'a'] ?? '')) : plain;
  }, [x, waiting, firstSplice, calm, speed, temps, c, seedKey, names]);
  const frames = useMemo(() => (x ? framesOf(x.start, x.events, c) : []), [x, c]);
  const markers = useMemo(() => (x ? markersOf(x.start, x.events) : {}), [x]);
  const player = usePlayer(on ? table : null, { playKey: x?.key ?? '', stepRounds: calm });
  const { k, done } = player;
  const cues = table?.cues;
  const now = cues?.[k];

  const frame = !x ? null : done ? x.end : now ? (frames[now.i] ?? x.start) : x.start;
  const beat = useMemo(
    () => (cues && now && frame ? beatAt(cues, k, frame, c, { names, basics, marker: (i) => markers[i], calm }) : null),
    [cues, now, k, frame, c, names, basics, markers, calm],
  );

  // each cue is heard once, in order; a jump to the end is silent
  const heard = useRef({ key: '', k: -1 });
  useEffect(() => {
    if (!x || !cues || !on) return;
    if (heard.current.key !== x.key) heard.current = { key: x.key, k: -1 };
    const from = heard.current.k;
    heard.current.k = Math.max(from, k);
    if (k <= from || k - from > 12) return;
    for (let i = from + 1; i <= k; i++) {
      const cue = cues[i]!;
      const before = cues.slice(0, i).filter((q) => q.round === cue.round && q.event.t === 'hit' && q.event.cashed).length;
      sound(cue, before, me);
    }
  }, [x, cues, on, k, me]);
  useEffect(() => () => rpgSfx.stopAll(), []);

  const round = now?.round ?? x?.from ?? 1;
  const lines = useMemo(() => {
    if (!x || !cues) return [];
    const out: { key: string; text: string }[] = [];
    for (let i = 0; i <= k; i++) {
      const q = cues[i]!;
      if (q.round !== round) continue;
      const text = lineOf(q.event, frames[q.i] ?? x.start, c, names);
      if (text) out.push({ key: `${x.key}:${q.i}`, text });
      const missed = missedAt(x.events, q.i);
      if (missed) out.push({ key: `${x.key}:${q.i}:miss`, text: say(missed === 'same' ? T.sameHalf : T.loneHalf) });
    }
    return out;
  }, [x, cues, k, round, frames, c, names]);
  const digest = useMemo(() => (x ? splitRounds(x.events).map((r) => {
    const t = tallyRound(r);
    const set = t.splices ? DIGESTS.splice : t.cashes && t.settled ? DIGESTS.cashSettle : t.cashes ? DIGESTS.cash : t.settled ? DIGESTS.settle : t.knots ? DIGESTS.knots
      : t.frazzled ? DIGESTS.frazzle : t.guards ? DIGESTS.guard : DIGESTS.plain;
    return say(pickLine(set, r.n), { n: r.n, k: t.cashes || t.knots, m: t.settled });
  }) : []), [x]);
  return { player, frame, beat, round, lines, digest, speed, setSpeed, calm };
}
