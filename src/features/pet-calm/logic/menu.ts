// What the menu shows, in which order, and what it remembers. Pure: time is passed in.
import { PATTERNS, SOUNDSCAPES, getPattern, lengthsFor } from '@/kits/pet-calm-kit';
import type { BreathPatternId, PaceOpts } from '@/kits/pet-calm-kit';
import { BREATH_ICON, BREATH_PINS, ENTRY_ORDER, OTHER_ENTRIES } from '../content/entries';
import type { BucketFilter, EntryId, IntentFilter, LengthBucket, MenuEntry, Recent, RunEnd, Variant } from '../types';

const DAY_MS = 86_400_000;
export const RECENTS_MAX = 6;
export const RECENTS_SHOWN = 3;
export const RECENT_DAYS = 14;
export const BUILT_STAGE = 1;

function breathLengthLabel(options: { seconds: number; label: string }[]): string {
  if (options.length === 1) return options[0].label;
  const minutes = options.map((o) => String(Math.round(o.seconds / 60)));
  return `${minutes.slice(0, -1).join(', ')} or ${minutes[minutes.length - 1]} min`;
}

export const ENTRIES: MenuEntry[] = [
  ...PATTERNS.map((p): MenuEntry => {
    const lengths = lengthsFor(p);
    return {
      id: p.id,
      tool: 'breath',
      name: p.name,
      blurb: p.blurb,
      icon: BREATH_ICON,
      intents: p.intents,
      lengthsSec: lengths.map((l) => l.seconds),
      lengthLabel: breathLengthLabel(lengths),
      kind: 'breath',
      stage: 1,
      pin: BREATH_PINS[p.id],
    };
  }),
  ...OTHER_ENTRIES,
];

const BY_ID = new Map<string, MenuEntry>(ENTRIES.map((e) => [e.id, e]));
export function getEntry(id: string | undefined): MenuEntry | undefined {
  return id === undefined ? undefined : BY_ID.get(id);
}
export function isBreathId(id: string | undefined): id is BreathPatternId {
  return PATTERNS.some((p) => p.id === id);
}

export function orderFor(intent: IntentFilter): EntryId[] {
  return ENTRY_ORDER[intent];
}

export function bucketOf(seconds: number): LengthBucket {
  if (seconds <= 60) return 'quick';
  return seconds <= 180 ? 'mid' : 'long';
}

export interface MenuFilter {
  intent: IntentFilter;
  bucket: BucketFilter;
  recents: Recent[];
  nowMs: number;
}

export function visibleEntries(entries: MenuEntry[], { intent, bucket, recents, nowMs }: MenuFilter): MenuEntry[] {
  const order = orderFor(intent);
  const place = (e: MenuEntry) => {
    const at = order.indexOf(e.id);
    return at < 0 ? order.length : at;
  };
  const list = entries
    .filter((e) => e.stage <= BUILT_STAGE)
    .filter((e) => intent === 'all' || e.intents.includes(intent))
    .filter((e) => bucket === 'any' || e.open === true || e.lengthsSec.some((s) => bucketOf(s) === bucket))
    .sort((a, b) => place(a) - place(b));
  const promoted = [...recents]
    .filter((r) => nowMs - r.at <= RECENT_DAYS * DAY_MS)
    .sort((a, b) => b.at - a.at)
    .flatMap((r) => list.find((e) => e.id === r.entry) ?? [])
    .slice(0, RECENTS_SHOWN);
  return [...promoted, ...list.filter((e) => !promoted.includes(e))];
}

// ---- recently used ------------------------------------------------------------------------------

export function pushRecent(list: Recent[], next: Recent): Recent[] {
  return [next, ...list.filter((r) => r.entry !== next.entry)].slice(0, RECENTS_MAX);
}

/** Stored prefs may be old or hand-edited: anything unknown is dropped. */
export function cleanRecents(raw: unknown): Recent[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r): r is Recent => typeof r === 'object' && r !== null && BY_ID.has((r as Recent).entry) && Number.isFinite((r as Recent).at))
    .map((r) => ({ entry: r.entry, at: r.at, variant: typeof r.variant === 'object' && r.variant !== null ? r.variant : {} }))
    .slice(0, RECENTS_MAX);
}

export function variantOf(recents: Recent[], id: EntryId): Variant {
  return recents.find((r) => r.entry === id)?.variant ?? {};
}

/** Which menu entry a finished run belongs to; the vent box belongs to none. */
export function entryOfRun(end: Pick<RunEnd, 'tool' | 'ref'>): EntryId | null {
  switch (end.tool) {
    case 'breath':
      return isBreathId(end.ref) ? end.ref : null;
    case 'sweep':
      return 'sense-sweep';
    case 'unknot':
      return 'unknot';
    case 'listen':
      return 'listen';
    case 'pause':
      return getEntry(end.ref)?.tool === 'pause' ? (end.ref as EntryId) : null;
    default:
      return null;
  }
}

/** "3 min", or "4 rounds" for a pattern that ends itself. */
export function lengthLabelFor(id: BreathPatternId, seconds: number, pace?: PaceOpts): string {
  const options = lengthsFor(getPattern(id), pace);
  return (options.find((o) => o.seconds === seconds) ?? options.reduce((a, b) => (Math.abs(b.seconds - seconds) < Math.abs(a.seconds - seconds) ? b : a))).label;
}

export function lastTimeLine(entry: MenuEntry, variant: Variant): string | null {
  if (entry.tool === 'breath' && isBreathId(entry.id) && variant.seconds) return `Last time: ${lengthLabelFor(entry.id, variant.seconds)}`;
  if (entry.tool === 'unknot' && variant.stops) return `Last time: ${variant.stops === 7 ? 'seven' : 'four'} stops`;
  if (entry.tool === 'listen') {
    const scape = SOUNDSCAPES.find((s) => s.id === variant.scape);
    return scape ? `Last time: ${scape.name}` : null;
  }
  return null;
}
