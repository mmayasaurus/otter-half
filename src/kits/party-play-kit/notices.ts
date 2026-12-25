// Notices to the partner, and the budget that keeps them rare: one per game per day, three a day for the whole
// Sandbar, no exceptions, no re-nudges (spec 4.12).
import { gameTitle } from './catalog-data';
import { COLL, NOTICES_PER_DAY, NOTIFY_PREFS, SANDBAR_ID } from './config';
import { checkCopy } from './copy-check';
import { outboxId } from './ids';
import { ensureLoaded, runtime } from './runtime';
import type { Runtime } from './runtime';
import type { InstalledFeature, Whereabouts } from './ports';
import { NOTICE } from './strings';
import { PartyError } from './types';
import type { Finishable, MemberId, ModuleId, NoticeKind, OutboxDoc } from './types';

const PLATFORM_KIND = { turn: 'turn', waiting: 'gift', reveal: 'info', invite: 'nudge' } as const;

export function budgetDecision(ledger: OutboxDoc | undefined, moduleId: ModuleId): 'send' | 'drop' {
  const sent = ledger?.sent ?? {};
  if (Object.prototype.hasOwnProperty.call(sent, moduleId)) return 'drop';
  return Object.keys(sent).length >= NOTICES_PER_DAY ? 'drop' : 'send';
}

/** Is the partner looking at this game right now? */
export function isInGame(where: Whereabouts, gameLink: string): boolean {
  if (!where.online || !where.at) return false;
  return where.at === gameLink || where.at.startsWith(`${gameLink}/`) || where.at.startsWith(`${gameLink}?`);
}

export const noticeKey = (moduleId: ModuleId, recipient: MemberId): string => `party:${moduleId}:${recipient}`;

/** What the notice says and where it leads. Quiet rounds never name the game when the Sandbar can stand in for it. */
export function noticeContent(moduleId: ModuleId, kind: NoticeKind, quiet: boolean, text: string | undefined,
  sandbarInstalled: boolean): { feature: ModuleId; title: string; body: string } {
  if (quiet) return { feature: sandbarInstalled ? SANDBAR_ID : moduleId, title: NOTICE.quiet.title, body: NOTICE.quiet.body };
  const title = gameTitle(moduleId);
  if (kind === 'waiting' || kind === 'reveal') {
    return { feature: moduleId, title: NOTICE[kind].title, body: text ?? NOTICE[kind].body(title) };
  }
  return { feature: moduleId, title: NOTICE[kind].title(title), body: text ?? '' };
}

/** What the recipient chose on the Sandbar's Comfort screen. Anything missing means on; `vague` means off. */
export type NoticePrefs = Partial<Record<NoticeKind | 'vague', boolean>>;

let installed: readonly InstalledFeature[] = [];
/** PartyProviders keeps this current, so a quiet notice knows whether there is a Sandbar to point at. */
export function setInstalled(features: readonly InstalledFeature[]): void {
  installed = features;
}

// One at a time: two notices in the same moment must not both read the ledger before either has written it.
let queue: Promise<unknown> = Promise.resolve();

export function sendNotice(rt: Runtime, target: { moduleId: ModuleId; quiet?: boolean }, kind: NoticeKind, text?: string): Promise<void> {
  const job = queue.then(() => deliver(rt, target, kind, text));
  queue = job.catch(() => undefined);
  return job;
}

async function deliver(rt: Runtime, target: { moduleId: ModuleId; quiet?: boolean }, kind: NoticeKind, text?: string): Promise<void> {
  const { ports, me, partner } = rt;
  if (!partner || isInGame(rt.whereabouts(), ports.link(target.moduleId))) return;
  await ensureLoaded(rt, COLL.outbox, NOTIFY_PREFS);
  const prefs = ports.docs.get<NoticePrefs>(NOTIFY_PREFS, partner)?.data;
  if (prefs?.[kind] === false) return;
  const id = outboxId(ports.today(), me);
  if (budgetDecision(ports.docs.get<OutboxDoc>(COLL.outbox, id)?.data, target.moduleId) === 'drop') return;
  const { feature, title, body } = noticeContent(target.moduleId, kind, Boolean(target.quiet) || prefs?.vague === true, text,
    installed.some((f) => f.id === SANDBAR_ID));
  const sent = await ports.notifyPartner({
    feature, title, body, kind: PLATFORM_KIND[kind], link: ports.link(feature), key: noticeKey(target.moduleId, partner),
  });
  if (sent === null) return; // the platform's own throttle held it back: the day's allowance is still there
  await ports.docs.merge(COLL.outbox, id, { sent: { [target.moduleId]: { kind, at: ports.now() } } }, { private: true });
}

export async function notifyPartner(target: Finishable, kind: NoticeKind, text: string): Promise<void> {
  const rt = runtime();
  if (typeof text !== 'string' || !text.trim() || text.length > 100) throw new PartyError('copy', 'at most 100 characters');
  const banned = checkCopy(text);
  if (banned.length) throw new PartyError('copy', banned.join(', '));
  await sendNotice(rt, target, kind, text.trim());
}
