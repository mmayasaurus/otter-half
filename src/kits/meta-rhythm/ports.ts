// The seams to notices, the feed, toasts, stats and the economy's rest switch. Each port has a working default on
// top of the platform services; `configureRhythm` replaces the ones it names (null switches one off).
import { activity, notify } from '@/core/services';
import { MODULE_ID } from './config';
import type { RhythmPorts } from './types';

const quiet = (work: Promise<unknown>): void => {
  work.catch((err: unknown) => console.warn('[meta-rhythm] a side message did not go out', err));
};
const tagKey = (tag: string): string => `${MODULE_ID}:${tag}`;

const DEFAULTS: RhythmPorts = {
  toast: (t) => quiet(import('./toast').then((m) => m.showToast(t))),
  postFeed: (p) =>
    quiet(
      activity.post({
        feature: MODULE_ID,
        text: p.predicate ?? p.line,
        icon: FEED_ICON[p.kind] ?? '🐾',
        link: p.link ?? '/',
        together: p.actors === 'raft',
        key: p.dedupeKey,
      }),
    ),
  notifyPartner: (n) =>
    quiet(
      notify.partner({
        feature: MODULE_ID,
        title: n.title,
        body: n.body,
        link: n.link,
        kind: 'gift',
        key: n.tag ? tagKey(n.tag) : undefined,
      }),
    ),
  resolveNotice: (tag) => quiet(notify.clear(tagKey(tag))),
};

const FEED_ICON: Record<string, string> = {
  'rhythm.milestone': '🐚',
  'rhythm.paw.live': '🐾',
  'rhythm.tide': '🌊',
  'rhythm.ashore': '🧳',
  'rhythm.aboard': '⛵',
};

let current: RhythmPorts = { ...DEFAULTS };

export function configureRhythm(ports: RhythmPorts): void {
  current = { ...current, ...ports };
}

/** Call a port. A port that is missing or throws changes nothing for the kit. */
export function port<K extends keyof RhythmPorts>(name: K, ...args: Parameters<NonNullable<RhythmPorts[K]>>): void {
  const fn = current[name] as ((...a: unknown[]) => void) | undefined;
  if (!fn) return;
  try {
    fn(...args);
  } catch (err) {
    console.warn(`[meta-rhythm] port '${name}' failed`, err);
  }
}
