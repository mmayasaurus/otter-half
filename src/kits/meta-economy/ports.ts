// What this kit needs from kits above it, as narrow ports (spec 3.8). Unwired ports fall back to the platform
// services, so the economy works on its own from the first day.
import { useSyncExternalStore, type ReactElement } from 'react';
import { MODULE_ID, serviceFeed, serviceNotify } from './store';
import { builtInClock } from './clock';
import type { DayClock, FeedPort, MemberId, NotifyPort, RewardsDeps, StatsPort } from './types';

let deps: RewardsDeps = {};
const listeners = new Set<() => void>();

/** Called once by whoever wires the kits together. Later calls merge over earlier ones. */
export function configureRewards(next: RewardsDeps): void {
  deps = { ...deps, ...next };
  listeners.forEach((fn) => fn());
}

export const clock = (): DayClock => deps.dayClock ?? builtInClock;
export const today = (): string => clock().localDay();

/** One feed moment: `line` is the whole sentence, `predicate` the same without its subject. */
export interface FeedMoment {
  kind: string;
  line: string;
  predicate: string;
  weight: 1 | 2 | 3;
  link: string;
  dedupeKey: string;
  icon: string;
}

export async function postFeed(moment: FeedMoment): Promise<void> {
  const port: FeedPort | undefined = deps.feed;
  if (port) {
    const { kind, line, weight, link, dedupeKey } = moment;
    await port.post({ kind, moduleId: MODULE_ID, line, actors: 'raft', weight, link, dedupeKey });
    return;
  }
  await serviceFeed.post({
    feature: MODULE_ID, text: moment.predicate, icon: moment.icon, link: moment.link, together: true,
    key: `${MODULE_ID}:${moment.dedupeKey}`,
  });
}

/** The one notice this kit sends: a pouch for the partner. */
export async function sendPouchNotice(n: { title: string; body: string; ledgerId: string }): Promise<void> {
  const link = '/purse?view=gifts';
  const port: NotifyPort | undefined = deps.notify;
  if (port) {
    await port.send({
      to: 'partner', cls: 'partner', kind: 'gift.arrived', moduleId: MODULE_ID, title: n.title, body: n.body, link,
      tag: n.ledgerId, actionable: true, sealed: true,
    });
    return;
  }
  await serviceNotify.partner({ feature: MODULE_ID, title: n.title, body: n.body, link, kind: 'gift', key: `pouch:${n.ledgerId}` });
}

export async function resolvePouchNotice(ledgerId: string): Promise<void> {
  if (deps.notify) await deps.notify.resolve(ledgerId);
  else await serviceNotify.clear(`pouch:${ledgerId}`);
}

const NO_STATS: StatsPort = { bump: () => undefined, max: () => undefined };
export const stats = (): StatsPort => deps.stats ?? NO_STATS;

export type RenderOtter = (memberId: MemberId, size: number) => ReactElement;
export function useRenderOtter(): RenderOtter | undefined {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => deps.renderOtter,
    () => deps.renderOtter,
  );
}

/** Test seam: forget everything that was wired. */
export function _resetPortsForTests(): void {
  deps = {};
}
