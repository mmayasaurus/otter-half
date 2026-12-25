// Consent arithmetic (spec sections 4.2-4.4). Pure: takes plain values, imports nothing from @/core.
import { TOPIC_DEFAULT } from './topics';
import type { DealInput, DealOptions, Depth, DialDepth, Prompt, SessionOptions, TopicTag } from './types';
import { ALL_TOPICS } from './types';

export type SwitchMap = Partial<Record<TopicTag, boolean>>;

export function toDial(value: unknown): DialDepth {
  return value === 1 || value === 2 || value === 3 ? value : 2;       // a missing or odd doc counts as Wade
}

/** min(mine, theirs); `theirs === null` means not paired yet, `undefined` means paired with no doc (Wade). */
export function effectiveDepth(mine: unknown, theirs: unknown | null): DialDepth {
  const a = toDial(mine);
  if (theirs === null) return a;
  const b = toDial(theirs);
  return a < b ? a : b;
}

export function mySwitch(tag: TopicTag, mine: SwitchMap | undefined): boolean {
  const v = mine?.[tag];
  return typeof v === 'boolean' ? v : TOPIC_DEFAULT[tag];
}

/** A topic is on only when both switches are on (defaults apply to both); unpaired: mine alone. */
export function jointOn(tag: TopicTag, mine: SwitchMap | undefined, theirs: SwitchMap | undefined | null): boolean {
  if (!mySwitch(tag, mine)) return false;
  return theirs === null ? true : mySwitch(tag, theirs);
}

export function topicsOn(mine: SwitchMap | undefined, theirs: SwitchMap | undefined | null): TopicTag[] {
  return ALL_TOPICS.filter((t) => jointOn(t, mine, theirs));
}

export function isSession(opts: DealOptions | SessionOptions): opts is SessionOptions {
  return typeof (opts as SessionOptions).minutes === 'number';
}

/** Depth >= 3: no rewards, feed lines, keepsakes or echoes for these answers. */
export function isHeavy(p: Pick<Prompt, 'depth'>): boolean {
  return p.depth >= 3;
}

/**
 * The cap of a deal (spec section 4.2): min(maxDepth, consent) plus the clamps for short sessions, single
 * deals, daily deals and the first-week shallows.
 */
export function dealCap(
  opts: DealOptions | SessionOptions,
  input: Pick<DealInput, 'effective' | 'diveAgreed' | 'today' | 'firstWeekEnds'>,
): Depth {
  let consent: Depth = input.effective;
  const session = isSession(opts);
  if (session && opts.dive === true && input.diveAgreed && opts.minutes >= 15) consent = 4;
  let cap = Math.min(opts.maxDepth, consent);
  if (session) {
    if (opts.minutes === 5) cap = Math.min(cap, 2);
    else if (opts.minutes === 10) cap = Math.min(cap, 3);
  } else {
    cap = Math.min(cap, 3);                                            // single deals never reach Dive
  }
  if (opts.kind === 'daily') {
    cap = Math.min(cap, 3);
    if (input.firstWeekEnds && input.today < input.firstWeekEnds) cap = 1;
  }
  return (cap < 1 ? 1 : cap) as Depth;
}

export interface AllowContext {
  cap: Depth;
  topicsOn: readonly TopicTag[];
  mutes: readonly TopicTag[];
  retired: readonly string[] | ReadonlySet<string>;
}

function has(list: readonly string[] | ReadonlySet<string>, id: string): boolean {
  return Array.isArray(list) ? list.includes(id) : (list as ReadonlySet<string>).has(id);
}

/** Every topic on for us, none muted by me, not retired, depth <= cap. */
export function allowed(p: Pick<Prompt, 'id' | 'depth' | 'topics'>, ctx: AllowContext): boolean {
  if (p.depth > ctx.cap) return false;
  if (has(ctx.retired, p.id)) return false;
  for (const tag of p.topics) {
    if (!ctx.topicsOn.includes(tag)) return false;
    if (ctx.mutes.includes(tag)) return false;
  }
  return true;
}
