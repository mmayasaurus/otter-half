// One quiet word to the partner at the end of a visit to a dive, if there is something in it for them (spec 7).
import { now } from '@/core/sdk';
import { notifyPartner } from '@/kits/party-play-kit';
import { MODULE } from './data';
import { HERE_TTL_MS } from './logic/plan';

interface Visit { sid: string; quiet: boolean; sealed: number; paired: boolean; heardAt: () => number }

let visit: Visit | null = null;

export function noteSeal(sid: string, x: { quiet: boolean; paired: boolean; heardAt: () => number }): void {
  if (visit?.sid !== sid) endVisit();
  visit = { sid, quiet: x.quiet, sealed: (visit?.sealed ?? 0) + 1, paired: (visit?.paired ?? false) || x.paired, heardAt: x.heardAt };
}

/** A seal taken back is nothing to tell anyone about. */
export function noteUnseal(sid: string): void {
  if (visit?.sid === sid) visit = visit.sealed > 1 ? { ...visit, sealed: visit.sealed - 1 } : null;
}

/** Called when the dive leaves the screen, however that happens. Safe to call twice. */
export function endVisit(): void {
  const v = visit;
  visit = null;
  if (!v || now() - v.heardAt() < HERE_TTL_MS) return; // they were here: they know
  const [kind, text] = v.paired
    ? ['reveal', 'Answers have surfaced in Deep Dive.'] as const
    : ['waiting', 'A bubble is waiting for you in Deep Dive.'] as const;
  notifyPartner({ id: v.sid, moduleId: MODULE, quiet: v.quiet }, kind, text)
    .catch((err: unknown) => console.warn('[party-deep-dive] a notice did not go through', err));
}
