// Share levels: the pure rules (spec 4.1, 4.2). No I/O, no React. Everything here is unit-tested.
import type { PresenceDetail, PrivacyTopic, ShareLevel } from '../types';

export const SHARE_ORDER: readonly ShareLevel[] = Object.freeze(['private', 'summary', 'full'] as const);

export const TOPICS: readonly PrivacyTopic[] = Object.freeze([
  'mood', 'goals', 'journal', 'play', 'presence', 'purchases',
] as const);

export const DEFAULT_LEVELS: Readonly<Record<PrivacyTopic, ShareLevel>> = Object.freeze({
  mood: 'summary',
  goals: 'summary',
  journal: 'private',
  play: 'full',
  presence: 'full',
  purchases: 'summary',
});

export function isShareLevel(value: unknown): value is ShareLevel {
  return value === 'private' || value === 'summary' || value === 'full';
}

export function isPrivacyTopic(value: unknown): value is PrivacyTopic {
  return typeof value === 'string' && (TOPICS as readonly string[]).includes(value);
}

function rank(level: ShareLevel): number {
  return SHARE_ORDER.indexOf(level);
}

/** The stricter of two levels. */
export function minLevel(a: ShareLevel, b: ShareLevel): ShareLevel {
  return rank(a) <= rank(b) ? a : b;
}

/** True when `next` shares less than `prev`. */
export function isLowered(prev: ShareLevel, next: ShareLevel): boolean {
  return rank(next) < rank(prev);
}

/** Keep only well-formed topic → level pairs from whatever was stored. */
export function sanitizeLevels(raw: unknown): Partial<Record<PrivacyTopic, ShareLevel>> {
  const out: Partial<Record<PrivacyTopic, ShareLevel>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const topic of TOPICS) {
    const v = (raw as Record<string, unknown>)[topic];
    if (isShareLevel(v)) out[topic] = v;
  }
  return out;
}

/**
 * My level for a topic. `levels === null` means "my privacy document has not loaded on this phone": fail closed.
 * A loaded document with the topic missing reads as the default.
 */
export function levelOf(
  levels: Partial<Record<PrivacyTopic, ShareLevel>> | null | undefined,
  topic: PrivacyTopic,
): ShareLevel {
  if (levels == null) return 'private';
  const v = levels[topic];
  return isShareLevel(v) ? v : DEFAULT_LEVELS[topic];
}

/** The Locker level is a ceiling; an item's own dial can only make things more private. */
export function effectiveFrom(mine: ShareLevel, itemLevel?: ShareLevel): ShareLevel {
  return minLevel(mine, itemLevel ?? 'full');
}

function unwrap<T>(v: T | (() => T)): T {
  return typeof v === 'function' ? (v as () => T)() : v;
}

/** Pick what to publish at a level. null at 'private', and at 'summary' when no summary variant is given. */
export function pickVariant<T>(
  level: ShareLevel,
  variants: { full: T | (() => T); summary?: T | (() => T) },
): T | null {
  if (level === 'full') return unwrap(variants.full);
  if (level === 'summary' && variants.summary !== undefined) return unwrap(variants.summary);
  return null;
}

/** The presence topic's level as what the shell may publish. */
export function presenceDetailFor(level: ShareLevel): PresenceDetail {
  return level === 'full' ? 'area' : level === 'summary' ? 'here' : 'napping';
}

/** What actually goes out as my presence. Never a screen name, never a time. */
export function shapePresenceFor(
  detail: PresenceDetail,
  raw: { area?: string; live?: boolean },
): { here: boolean; area?: string } {
  if (detail === 'area') return raw.area ? { here: true, area: raw.area } : { here: true };
  if (detail === 'here') return { here: true };
  return { here: raw.live === true };
}
