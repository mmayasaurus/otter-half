// What the stage draws while an exchange plays. The run keeps only the state after it, so the state before is worked out backwards when
// this phone does not have it. For drawing only: when playback ends the stage shows the stored state again.
import type { BattleEvent, BattleState, ContentIndex, Knot, SnarlDef, Unit } from '@/kits/rpg-engine';
import { upright } from './units';

const FOCUS_MAX = 3;
const TETHER_MAX = 5;
/** Longer than any fight: a mark or status whose real clock is not known shows no number that could be wrong. */
const UNKNOWN_TURNS = 2;
const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));

type Edit = (u: Unit) => Partial<Unit> | null;
function edit(s: BattleState, uid: string, change: Edit): BattleState {
  let hit = false;
  const units = s.units.map((u) => {
    if (u.uid !== uid) return u;
    const patch = change(u);
    if (!patch) return u;
    hit = true;
    return { ...u, ...patch };
  });
  return hit ? { ...s, units } : s;
}
const everyone = (s: BattleState, delta: number): BattleState => ({
  ...s, units: s.units.map((u) => (upright(u) ? { ...u, focus: clamp(u.focus + delta, 0, FOCUS_MAX) } : u)),
});
const dropKnots = (s: BattleState, src: string): BattleState => {
  const next = { ...s, knots: s.knots.filter((k) => k.src !== src) };
  if (next.windUp?.foe === src) delete next.windUp;
  return next;
};
const snarlUid = (s: BattleState): string => s.units.find((u) => u.kind === 'snarl')?.uid ?? s.units.find((u) => u.side === 'foe')?.uid ?? 's0';
/** The moves a wind-up of this Snarl ends in. */
export function payloadsOf(s: BattleState, c: ContentIndex): Set<string> {
  const snarl = s.units.find((u) => u.kind === 'snarl');
  const def = snarl && c.get<SnarlDef>('snarl', snarl.defId);
  return new Set(def?.phases.map((p) => p.knots.effectId) ?? []);
}
const lossOf = (e: Extract<BattleEvent, { t: 'hit' }>): number => Math.max(0, e.amount - (e.covered ?? 0));

/** One event, forwards. An event from a newer engine changes nothing. `by`: who is acting, for the owner of a mark. */
export function applyEvent(s: BattleState, e: BattleEvent, by: string, payloads: ReadonlySet<string>): BattleState {
  switch (e.t) {
    case 'round':
      // the breath everybody takes between two rounds has no event of its own
      return e.n > s.round ? { ...everyone(s, 1), round: e.n } : s;
    case 'act':
      return payloads.has(e.use) && s.units.some((u) => u.uid === e.uid && u.kind === 'snarl') ? dropKnots(s, e.uid) : s;
    case 'hit':
      return edit(s, e.dst, (u) => ({ hp: clamp(u.hp - lossOf(e), 0, u.maxHp), cover: Math.max(0, u.cover - (e.covered ?? 0)) }));
    case 'steady':
      return edit(s, e.dst, (u) => ({ hp: clamp(u.hp + e.amount, 0, u.maxHp) }));
    case 'cover':
      return edit(s, e.dst, () => ({ cover: e.amount }));
    case 'focus':
      return edit(s, e.uid, (u) => ({ focus: clamp(u.focus + e.delta, 0, FOCUS_MAX) }));
    case 'mark':
      return edit(s, e.dst, (u) => {
        const others = u.marks.filter((m) => m.id !== e.id);
        if (e.op !== 'add') return { marks: others };
        return { marks: [...others, { id: e.id, turns: u.marks.find((m) => m.id === e.id)?.turns ?? UNKNOWN_TURNS, by }] };
      });
    case 'status':
      if (e.dst === 'field') {
        const { weather, ...clear } = s;
        return e.op === 'end' ? (weather === e.id ? clear : s) : { ...s, weather: e.id };
      }
      return edit(s, e.dst, (u) => {
        const others = u.statuses.filter((x) => x.id !== e.id);
        if (e.op === 'end') return { statuses: others };
        return e.op === 'add' ? { statuses: [...others, { id: e.id, turns: UNKNOWN_TURNS, stacks: 1, by }] } : null;
      });
    case 'tether':
      return { ...s, tether: clamp(s.tether + e.delta, 0, TETHER_MAX) };
    case 'knot': {
      const known = s.knots.some((k) => k.id === e.id);
      const knots = known ? s.knots : [...s.knots, { id: e.id, need: 'any', by: 'either', untied: false, src: snarlUid(s) } satisfies Knot];
      return { ...s, knots: knots.map((k) => (k.id === e.id ? { ...k, untied: e.op === 'untie' } : k)) };
    }
    case 'stagger':
      return s.units.some((u) => u.uid === e.uid && u.kind === 'snarl') ? dropKnots(s, e.uid) : s;
    case 'frazzle':
      return edit(s, e.uid, () => ({ frazzled: true, hp: 0, focus: 0, cover: 0, marks: [], statuses: [] }));
    case 'rally':
      return edit(s, e.uid, () => ({ frazzled: false, hp: 0, focus: 0 }));
    case 'settle':
      return dropKnots(edit(s, e.uid, () => ({ settled: true, hp: 0, cover: 0, marks: [], statuses: [] })), e.uid);
    case 'away':
      return dropKnots(edit(s, e.uid, () => ({ away: true, cover: 0, marks: [], statuses: [] })), e.uid);
    case 'end':
      return e.outcome ? { ...s, outcome: e.outcome } : s;
    default:
      return s;
  }
}

/** Every step of an exchange: `frames[i]` is what the stage shows once event i has happened. */
export function framesOf(start: BattleState, events: readonly BattleEvent[], c: ContentIndex): BattleState[] {
  const payloads = payloadsOf(start, c);
  let s = start;
  let by = '';
  return events.map((e) => {
    if (e.t === 'act') by = e.uid;
    s = applyEvent(s, e, by, payloads);
    return s;
  });
}

/** Cover a unit had before event i, as far as the events tell: the last amount given, less what was used of it since. */
function coverBefore(events: readonly BattleEvent[], i: number, uid: string): number {
  let used = 0;
  for (let j = i - 1; j >= 0; j--) {
    const e = events[j]!;
    if (e.t === 'hit' && e.dst === uid) used += e.covered ?? 0;
    if (e.t === 'cover' && e.dst === uid) return Math.max(0, e.amount - used);
  }
  return 0;
}

/** Walks an exchange backwards from the state it ended in. */
export function rewind(end: BattleState, events: readonly BattleEvent[]): BattleState {
  const first = events.find((e) => e.t === 'round');
  let s: BattleState = { ...end };
  delete s.outcome;
  if (events.length > 0 && !events.some((e) => e.t === 'end')) s = everyone(s, -1);
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    switch (e.t) {
      case 'round':
        if (e !== first) s = everyone(s, -1);
        break;
      case 'hit':
        s = edit(s, e.dst, (u) => ({ hp: clamp(u.hp + lossOf(e), 0, u.maxHp), cover: u.cover + (e.covered ?? 0) }));
        break;
      case 'steady':
        s = edit(s, e.dst, (u) => ({ hp: clamp(u.hp - e.amount, 0, u.maxHp) }));
        break;
      case 'cover':
        s = edit(s, e.dst, () => ({ cover: coverBefore(events, i, e.dst) }));
        break;
      case 'focus':
        s = edit(s, e.uid, (u) => ({ focus: clamp(u.focus - e.delta, 0, FOCUS_MAX) }));
        break;
      case 'mark':
        s = edit(s, e.dst, (u) => {
          const others = u.marks.filter((m) => m.id !== e.id);
          return { marks: e.op === 'add' ? others : [...others, { id: e.id, turns: 1, by: '' }] };
        });
        break;
      case 'status':
        if (e.dst === 'field') {
          const { weather: _gone, ...clear } = s;
          if (e.op === 'add') s = clear;
          else if (e.op === 'end') s = { ...s, weather: e.id };
        } else {
          s = edit(s, e.dst, (u) => {
            const others = u.statuses.filter((x) => x.id !== e.id);
            return e.op === 'tick' ? null : { statuses: e.op === 'add' ? others : [...others, { id: e.id, turns: 1, stacks: 1, by: '' }] };
          });
        }
        break;
      case 'tether':
        s = { ...s, tether: clamp(s.tether - e.delta, 0, TETHER_MAX) };
        break;
      case 'knot':
        if (e.op === 'show') s = { ...s, knots: s.knots.filter((k) => k.id !== e.id) };
        else {
          const known = s.knots.some((k) => k.id === e.id);
          const knots = known ? s.knots : [...s.knots, { id: e.id, need: 'any', by: 'either', untied: true, src: snarlUid(s) } satisfies Knot];
          s = { ...s, knots: knots.map((k) => (k.id === e.id ? { ...k, untied: e.op === 'retie' } : k)) };
        }
        break;
      case 'frazzle':
        s = edit(s, e.uid, () => ({ frazzled: false }));
        break;
      case 'rally':
        s = edit(s, e.uid, () => ({ frazzled: true, hp: 0, focus: 0 }));
        break;
      case 'settle':
        s = edit(s, e.uid, () => ({ settled: false }));
        break;
      case 'away':
        s = edit(s, e.uid, () => ({ away: undefined }));
        break;
      default:
        break;
    }
  }
  // nobody who stands is at nothing
  return { ...s, round: first?.t === 'round' ? first.n : s.round, units: s.units.map((u) => (upright({ ...u, hp: 1 }) && u.hp < 1 ? { ...u, hp: 1 } : u)) };
}
