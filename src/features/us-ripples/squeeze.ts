// Squeeze: the hold signal, the shared view function, paw-print rules and milestones (spec 4.11–4.12). Pure.
import {
  BEAT_MS, HOLD_STALE_MS, LINK_MS, MAX_HOLD_SECS, MAX_PRINTS, PAW_TAP_AFTER_MS, PAW_TAP_COOLDOWN_MS,
  SQUEEZE_MILESTONES, WARM_MS,
} from './constants';
import type { HoldSignal, MemberId, PawPrint, Row } from './types';

export type SqueezePhase = 'idle' | 'theirs' | 'alone' | 'linked' | 'complete';

export interface SqueezeView {
  phase: SqueezePhase;
  /** max(mine, theirs) when both hold */
  linkAt: number | null;
  /** 'sq-' + linkAt: identical on both phones because both t0 values are transmitted */
  sid: string | null;
  /** 0..1 over LINK_MS since linkAt */
  progress: number;
  /** floor((now - linkAt) / BEAT_MS), -1 when not linked */
  beat: number;
  /** now - mine while alone, else 0 */
  aloneMs: number;
  /** aloneMs >= WARM_MS */
  warmed: boolean;
}

/** The partner's press time from their presence state, or null when absent, offline or stale. */
export function freshHold(raw: unknown, online: boolean, now: number): number | null {
  if (!online || raw == null || typeof raw !== 'object') return null;
  const hold = raw as Partial<HoldSignal>;
  if (typeof hold.t0 !== 'number' || typeof hold.beat !== 'number') return null;
  if (!Number.isFinite(hold.t0) || !Number.isFinite(hold.beat)) return null;
  if (now - hold.beat > HOLD_STALE_MS) return null;
  return hold.t0;
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

export function squeezeView(i: {
  mine: number | null;
  theirs: number | null;
  now: number;
  done: ReadonlySet<string>;
}): SqueezeView {
  const { mine, theirs, now, done } = i;
  if (mine == null && theirs == null) {
    return { phase: 'idle', linkAt: null, sid: null, progress: 0, beat: -1, aloneMs: 0, warmed: false };
  }
  if (mine == null) {
    return { phase: 'theirs', linkAt: null, sid: null, progress: 0, beat: -1, aloneMs: 0, warmed: false };
  }
  if (theirs == null) {
    const aloneMs = Math.max(0, now - mine);
    return { phase: 'alone', linkAt: null, sid: null, progress: 0, beat: -1, aloneMs, warmed: aloneMs >= WARM_MS };
  }
  const linkAt = Math.max(mine, theirs);
  return linkedView(linkAt, `sq-${linkAt}`, now, done);
}

function linkedView(linkAt: number, sid: string, now: number, done: ReadonlySet<string>): SqueezeView {
  const since = Math.max(0, now - linkAt);
  const progress = clamp01(since / LINK_MS);
  return {
    phase: progress >= 1 || done.has(sid) ? 'complete' : 'linked',
    linkAt,
    sid,
    progress,
    beat: Math.floor(since / BEAT_MS),
    aloneMs: 0,
    warmed: false,
  };
}

/**
 * Print mode: my hold alone runs the same three beats against a paw the partner left earlier.
 * `linkAt = mine`, `sid = 'pp-' + printId`.
 */
export function printView(i: { mine: number | null; printId: string; now: number; done: ReadonlySet<string> }): SqueezeView {
  if (i.mine == null) {
    return { phase: 'theirs', linkAt: null, sid: null, progress: 0, beat: -1, aloneMs: 0, warmed: false };
  }
  return linkedView(i.mine, `pp-${i.printId}`, i.now, i.done);
}

/** Whole seconds a link lasted, capped. */
export function holdSecs(linkAt: number, now: number): number {
  return Math.min(MAX_HOLD_SECS, Math.max(0, Math.round((now - linkAt) / 1000)));
}

/** '0:07' */
export function holdClock(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Pips filled (0..3): one each on beats 1, 2 and 3. */
export function pipsFilled(view: Pick<SqueezeView, 'phase' | 'beat'>): number {
  if (view.phase === 'complete') return 3;
  if (view.phase !== 'linked') return 0;
  return Math.min(3, Math.max(0, view.beat));
}

// ── paw prints ───────────────────────────────────────────────────────────────────────────────────────────
const isOpen = (p: Row<PawPrint>): boolean => Boolean(p.data) && p.data.pressedAt == null && p.data.takenBack == null;

export function myOpenPrints(prints: Row<PawPrint>[], me: MemberId): Row<PawPrint>[] {
  return prints
    .filter((p) => isOpen(p) && p.data.from === me)
    .sort((a, b) => a.data.leftAt - b.data.leftAt || (a.id < b.id ? -1 : 1));
}

export function printsForMe(prints: Row<PawPrint>[], me: MemberId): Row<PawPrint>[] {
  return prints
    .filter((p) => isOpen(p) && p.data.to === me)
    .sort((a, b) => b.data.leftAt - a.data.leftAt || (a.id < b.id ? 1 : -1));
}

/** Ids of my oldest unpressed prints that must wash out so a new one fits under MAX_PRINTS. */
export function printsToEvict(prints: Row<PawPrint>[], me: MemberId): string[] {
  const open = myOpenPrints(prints, me);
  const over = open.length - (MAX_PRINTS - 1);
  return over > 0 ? open.slice(0, over).map((p) => p.id) : [];
}

/** Pressing on the Raft day the print was left counts like a live squeeze; later it is an answer. */
export function pressMoment(printDay: string, today: string): 'together' | 'answered' {
  return printDay === today ? 'together' : 'answered';
}

// ── milestones, time-zone anchor, paw tap ────────────────────────────────────────────────────────────────
export function milestoneAt(total: number): number | null {
  return (SQUEEZE_MILESTONES as readonly number[]).includes(total) ? total : null;
}

/** Milestones crossed going from `before` to `after` (normally one step, but two phones may both count). */
export function milestonesCrossed(before: number, after: number): number[] {
  return SQUEEZE_MILESTONES.filter((m) => before < m && m <= after);
}

/**
 * The zone that defines "the Raft day" for squeezes: the profile zone of the member with the smaller id, so
 * both phones agree on which day a squeeze belongs to even across time zones.
 */
export function anchorZone(
  ids: readonly MemberId[],
  places: Readonly<Record<string, { tz?: string } | undefined>> | undefined,
  fallback: string,
): string {
  const first = [...ids].filter(Boolean).sort()[0];
  const tz = first ? places?.[first]?.tz : undefined;
  return typeof tz === 'string' && tz.length > 0 ? tz : fallback;
}

/** Should a lone hold send the one gentle paw tap? Partner online but elsewhere, and not within the hour. */
export function shouldPawTap(i: {
  aloneMs: number;
  partnerOnline: boolean;
  partnerAt: string | null;
  lastTapAt: number;
  now: number;
}): boolean {
  if (i.aloneMs < PAW_TAP_AFTER_MS || !i.partnerOnline) return false;
  if (i.partnerAt && i.partnerAt.includes('us-ripples')) return false;
  return i.now - i.lastTapAt > PAW_TAP_COOLDOWN_MS;
}

/** The partner is "in the water" when they are online on one of this feature's screens. */
export function inTheWater(presence: { online: boolean; at: string | null }): boolean {
  return presence.online && Boolean(presence.at && presence.at.includes('us-ripples'));
}
