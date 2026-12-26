// Turns the events of an exchange into a timetable. Pure: no clock, no sound, no React.
import { rollInt, rollKey } from '@/kits/rpg-engine';
import type { BattleEvent, BattleState, ContentIndex, Id } from '@/kits/rpg-engine';
import { battleLineIds, type LineMoment } from '@/kits/rpg-content';
import type { Seat } from './types';

export interface Cue {
  /** Index of its event in the exchange. The stage shows the state after it from `at` on. */
  i: number; at: number; dur: number; event: BattleEvent; round: number;
  /** Something a hero says while this happens. One a round at most. */
  line?: { uid: Seat; text: string };
}
export interface Timetable { cues: Cue[]; total: number; rounds: { n: number; at: number; end: number; cue: number }[] }

export const ROUND_LIMIT = 6000;
const FLOOR = 0.6;
const REDUCED = 150;
const TOGETHER = 40;

/** Shown for, and how long until the next one may start. */
type Beat = [dur: number, next: number];
function beatOf(e: BattleEvent, o: { rounds: number; firstSplice: boolean }): Beat {
  const plain = (ms: number): Beat => [ms, ms];
  switch (e.t) {
    case 'round': return o.rounds > 1 ? plain(500) : [0, 0];
    case 'act': return plain(420);
    case 'hit': return plain(e.cashed ? 420 : 260);
    case 'steady': return plain(260);
    case 'rally': return plain(600);
    case 'cover': case 'focus': return [120, 40];
    case 'mark': case 'status': return plain(160);
    case 'tether': return plain(200);
    case 'knot': return plain(340);
    case 'stagger': return plain(700);
    case 'splice': return plain(o.firstSplice ? 2600 : 1600);
    case 'frazzle': return plain(500);
    case 'settle': return [1200, 600];
    case 'away': return plain(600);
    case 'say': return [900, 300];
    // `end`, and whatever a newer engine may send
    default: return [0, 0];
  }
}
const KNOWN = new Set(['round', 'act', 'hit', 'steady', 'rally', 'cover', 'focus', 'mark', 'status', 'tether', 'knot', 'stagger', 'splice', 'frazzle', 'settle', 'away', 'say', 'end']);
export const isKnown = (e: BattleEvent): boolean => KNOWN.has(e.t);

/** Events that belong to one blow on several targets: from the first hit to the last new target it reaches. */
function volleys(events: readonly BattleEvent[]): boolean[] {
  const fast = events.map(() => false);
  let from = -1;
  let seen: string[] = [];
  events.forEach((e, i) => {
    if (e.t === 'act' || e.t === 'round') [from, seen] = [-1, []];
    if (e.t !== 'hit' || seen.includes(e.dst)) return;
    seen.push(e.dst);
    if (from >= 0) for (let j = from; j < i; j++) fast[j] = true;
    else from = i;
  });
  return fast;
}

export function buildCues(events: readonly BattleEvent[], o: { reduced?: boolean; speed?: 1 | 2; firstSplice?: boolean } = {}): Timetable {
  const count = events.filter((e) => e.t === 'round').length;
  const fast = volleys(events);
  const cues: Cue[] = [];
  const rounds: Timetable['rounds'] = [];
  let clock = 0;
  let i = 0;
  while (i < events.length) {
    let end = i + 1;
    while (end < events.length && events[end]!.t !== 'round') end += 1;
    const first = events[i]!;
    const n = first.t === 'round' ? first.n : (rounds.at(-1)?.n ?? 1);
    const beats = events.slice(i, end).map((e, k): Beat => {
      const [dur, next] = beatOf(e, { rounds: count, firstSplice: Boolean(o.firstSplice) });
      if (o.reduced) return dur > 0 ? [REDUCED, REDUCED] : [0, 0];
      return fast[i + k] ? [dur, TOGETHER] : [dur, next];
    });
    const length = beats.reduce((t, b) => t + b[1], 0);
    const squeeze = (length > ROUND_LIMIT ? Math.max(FLOOR, ROUND_LIMIT / length) : 1) / (o.speed === 2 && !o.reduced ? 2 : 1);
    const at = clock;
    let last = clock;
    const cue = cues.length;
    beats.forEach(([dur, next], k) => {
      cues.push({ i: i + k, at: clock, dur: dur * squeeze, event: events[i + k]!, round: n });
      last = Math.max(last, clock + dur * squeeze);
      clock += next * squeeze;
    });
    clock = Math.max(clock, last);
    rounds.push({ n, at, end: clock, cue });
    i = end;
  }
  return { cues, total: clock, rounds };
}

/** The cue the clock stands in; -1 before the first. */
export function cueAt(cues: readonly Cue[], t: number): number {
  let lo = 0;
  let hi = cues.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid]!.at <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}
/** Everything still on show when cue `k` starts. */
export function showing(cues: readonly Cue[], k: number): Cue[] {
  const now = cues[k];
  if (!now) return [];
  const out: Cue[] = [];
  for (let j = Math.max(0, k - 14); j <= k; j++) if (j === k || cues[j]!.at + cues[j]!.dur > now.at + 1) out.push(cues[j]!);
  return out;
}

/** Gives each round at most one line from a hero, the same on both phones. */
export function withLines(
  table: Timetable, state: BattleState, c: ContentIndex, seedKey: string, temps: Record<Seat, readonly [Id, Id]>, fill: (text: string, uid: Seat) => string,
): Timetable {
  const cues = table.cues.slice();
  for (const { n } of table.rounds) {
    const options: { at: number; uid: Seat; moment: LineMoment }[] = [];
    cues.forEach((cue, at) => {
      if (cue.round !== n) return;
      const e = cue.event;
      if (e.t === 'hit' && e.cashed && (e.src === 'a' || e.src === 'b')) options.push({ at, uid: e.src, moment: 'cash' });
      if (e.t === 'rally' && (e.uid === 'a' || e.uid === 'b')) options.push({ at, uid: e.uid, moment: 'rally' });
      if (e.t === 'frazzle' && (e.uid === 'a' || e.uid === 'b')) options.push({ at, uid: e.uid, moment: 'sit' });
      if (e.t === 'end' && e.outcome === 'settled') options.push({ at, uid: rollInt(seedKey, `cheer|${n}`, 2) === 0 ? 'a' : 'b', moment: 'settled' });
    });
    const pick = options[rollInt(seedKey, rollKey('battle', state.encId, n, 'both', 'pick', 0), options.length)];
    if (!pick) continue;
    const ids = battleLineIds(pick.moment, temps[pick.uid]).filter((id) => c.line(id) !== undefined);
    const id = ids[rollInt(seedKey, rollKey('battle', state.encId, n, pick.uid, 'pick', 1), ids.length)];
    const text = id && c.line(id);
    if (text) cues[pick.at] = { ...cues[pick.at]!, line: { uid: pick.uid, text: fill(text, pick.uid) } };
  }
  return { ...table, cues };
}
