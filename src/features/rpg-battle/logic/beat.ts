// What is going on in the clearing at one moment of a playback, unit by unit. Drawn by the stage; nothing here has a clock.
import type { BattleEvent, BattleState, ContentIndex, Id, MarkId } from '@/kits/rpg-engine';
import { HIT_NOTE, say, T } from '../strings';
import type { Cue } from './director';

export interface Float { key: string; uid: string; text: string; sub?: string; tone: 'hit' | 'cash' | 'steady' | 'word' }
export interface Beat {
  acting: Record<string, 'act' | 'guard'>;
  floats: Float[];
  says: { key: string; uid: string; text: string }[];
  fx: { key: string; uid: string; kind: 'glow' | 'knot-undo' | 'spark' }[];
  settling: string[]; staggered: string[]; leaving: string[]; rising: string[];
  splice?: { key: string; opener: string; finisher: string; openId: Id; finishId: Id };
  round?: number;
  /** A pip is on its way along the line. */
  tether: string | null;
}
export const FLOAT_MS = 950;
export const SAY_MS = 1900;

const near = (cues: readonly Cue[], k: number, ms: number): Cue[] => {
  const now = cues[k];
  if (!now) return [];
  const out: Cue[] = [];
  for (let j = k; j >= 0 && now.at - cues[j]!.at < Math.max(ms, cues[j]!.dur); j--) out.unshift(cues[j]!);
  return out;
};
const during = (list: readonly Cue[], now: Cue): Cue[] => list.filter((q) => q === now || q.at + q.dur > now.at + 1);

export function nameOfUse(c: ContentIndex, uid: string, use: Id, basics: Record<string, string>): string {
  if (use === 'basic') return basics[uid] ?? '';
  if (use === 'guard') return 'Guard';
  if (use === 'rally') return 'Rally';
  if (use === 'splice') return '';
  return c.get<{ name: string }>('skill', use)?.name ?? c.get<{ name: string }>('move', use)?.name ?? '';
}

/** `marker(i)`: who left the mark that event i cashes, if it was the partner. */
export function beatAt(
  cues: readonly Cue[], k: number, state: BattleState, c: ContentIndex, o: { names: Record<string, string>; basics: Record<string, string>; marker(i: number): string | undefined; calm?: boolean },
): Beat {
  const beat: Beat = { acting: {}, floats: [], says: [], fx: [], settling: [], staggered: [], leaving: [], rising: [], tether: null };
  const now = cues[k];
  if (!now) return beat;
  let actor: BattleEvent | undefined;
  for (let j = k; j >= 0 && !actor; j--) {
    const e = cues[j]!.event;
    if (e.t === 'round') break;
    if (e.t === 'act') actor = e;
  }
  // the one who acts stays forward until somebody else does
  if (actor?.t === 'act' && now.event.t !== 'end') beat.acting[actor.uid] = actor.use === 'guard' ? 'guard' : 'act';

  for (const q of during(near(cues, k, 0), now)) {
    const e = q.event;
    if (e.t === 'round' && q.dur > 0) beat.round = e.n;
    if (e.t === 'splice') beat.splice = { key: `s${q.i}`, opener: e.opener, finisher: e.finisher, openId: e.openId, finishId: e.finishId };
    if (e.t === 'stagger') beat.staggered.push(e.uid);
    if (e.t === 'rally') beat.rising.push(e.uid);
    if (e.t === 'tether' && e.delta > 0) beat.tether = `t${q.i}`;
  }
  for (const q of near(cues, k, 1200)) {
    if (q.event.t === 'settle') beat.settling.push(q.event.uid);
    if (q.event.t === 'away') beat.leaving.push(q.event.uid);
  }
  for (const q of near(cues, k, SAY_MS)) {
    if (q.line) beat.says.push({ key: `l${q.i}`, uid: q.line.uid, text: q.line.text });
    if (q.event.t === 'say') {
      const said = c.line(q.event.lineId);
      if (said) beat.says.push({ key: `y${q.i}`, uid: q.event.uid, text: said.replaceAll('{a}', o.names.a ?? '').replaceAll('{b}', o.names.b ?? '') });
    }
  }
  if (o.calm) return beat;
  for (const q of near(cues, k, FLOAT_MS)) {
    const e = q.event;
    const key = `f${q.i}`;
    if (e.t === 'act') {
      const word = nameOfUse(c, e.uid, e.use, o.basics);
      if (word) beat.floats.push({ key, uid: e.uid, text: word, tone: 'word' });
    } else if (e.t === 'hit') {
      const past = Math.max(0, e.amount - (e.covered ?? 0));
      const note = e.note && say(HIT_NOTE[e.note]);
      if (e.note === 'slipped' || e.note === 'decoyed') beat.floats.push({ key, uid: e.dst, text: note!, tone: 'word' });
      else if (e.cashed) {
        const by = o.marker(q.i);
        beat.floats.push({ key, uid: e.dst, text: String(past), sub: by ? say(T.cashInBy, { hero: o.names[by] ?? '' }) : say(T.cashIn), tone: 'cash' });
        beat.fx.push({ key: `g${q.i}`, uid: e.dst, kind: 'glow' });
      } else beat.floats.push({ key, uid: e.dst, text: String(past), tone: 'hit', ...(note && { sub: note }) });
    } else if (e.t === 'steady') beat.floats.push({ key, uid: e.dst, text: `+${e.amount}`, tone: 'steady' });
    else if (e.t === 'knot' && e.op === 'untie') {
      const src = state.knots.find((x) => x.id === e.id)?.src ?? state.units.find((u) => u.kind === 'snarl')?.uid;
      if (src) beat.fx.push({ key: `k${q.i}`, uid: src, kind: 'knot-undo' });
    }
  }
  return beat;
}

/** For every cash-in: the hero who had left the mark, when that was somebody else. */
export function markersOf(start: BattleState, events: readonly BattleEvent[]): Record<number, string> {
  const left: Record<string, string> = {};
  const put = (uid: string, id: MarkId, by: string): void => { left[`${uid}/${id}`] = by; };
  for (const u of start.units) for (const m of u.marks) put(u.uid, m.id, m.by);
  const out: Record<number, string> = {};
  let actor = '';
  events.forEach((e, i) => {
    if (e.t === 'act') actor = e.uid;
    if (e.t === 'mark' && e.op === 'add') put(e.dst, e.id, actor);
    if (e.t === 'hit' && e.cashed) {
      const by = left[`${e.dst}/${e.cashed}`];
      if (by && by !== e.src && (by === 'a' || by === 'b')) out[i] = by;
    }
  });
  return out;
}
