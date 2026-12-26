// The one place the hub touches Bottle Post and Tideworks, so that a change over there is a change in one file here.
import { notify, useInbox, type Notice } from '@/core/notify';
import { rewards } from '@/core/rewards';

export const inviteTag = (featureId: string): string => `hub.invite:${featureId}`;

export async function sendInviteNotice(p: { featureId: string; icon: string; title: string; body: string; link: string }): Promise<void> {
  // Not actionable: an invite is not a debt, so it never sits in the Waiting tray.
  await notify.send({
    to: 'partner', cls: 'partner', kind: 'hub.invite', moduleId: 'meta-hub', title: p.title, body: p.body, link: p.link,
    tag: inviteTag(p.featureId), icon: p.icon, actionable: false,
  });
}

/** `both`: my partner's bottle about the same thing is settled too. */
export async function resolveInviteNotice(featureId: string, whose: 'me' | 'both' = 'me'): Promise<void> {
  await notify.resolve(inviteTag(featureId), { for: whose });
}

/** Shells a first finished go pays, or 0 when there is nothing to promise today. */
export function firstGoShells(): number {
  const p = rewards.preview('first.try');
  return p && p.leftToday > 0 ? p.shells : 0;
}

export interface WaitingTurn {
  featureId: string;
  count: number;
  /** The newest one's link. */
  link: string;
}
const cache = new WeakMap<readonly Notice[], WaitingTurn[]>();
const NONE: WaitingTurn[] = [];

/** Unresolved "it is your move" notices, grouped by feature, newest first. */
export function groupTurns(waiting: readonly Notice[]): WaitingTurn[] {
  const known = cache.get(waiting);
  if (known) return known;
  const byFeature = new Map<string, WaitingTurn>();
  for (const n of waiting) {
    if (n.cls !== 'turn') continue;
    const turn = byFeature.get(n.moduleId);
    if (turn) turn.count += 1;
    else byFeature.set(n.moduleId, { featureId: n.moduleId, count: 1, link: n.link });
  }
  const out = byFeature.size > 0 ? [...byFeature.values()] : NONE;
  cache.set(waiting, out);
  return out;
}

export function useWaitingTurns(): WaitingTurn[] {
  return groupTurns(useInbox().waiting);
}
