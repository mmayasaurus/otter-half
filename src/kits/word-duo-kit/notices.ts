// Inbox items the kit sends (spec 7.2). Every key ends in the recipient's member id: the platform clears a key
// from BOTH inboxes, so without it my own "seen" would delete the item my partner has not looked at yet.
import type { DuoIO } from './io';
import { fill, N } from './strings';
import type { DuoNotice, MemberId } from './types';
import { warnDev } from './validate';

export type NoticeKind = 'reveal' | 'ghost' | 'hint' | 'mail' | 'maildone';

export function noticeKey(moduleId: string, kind: NoticeKind, id: string, to: MemberId): string {
  return `${moduleId}:${kind}:${id}:${to}`;
}

/** Never throws: a notice that cannot be sent must not break the action that caused it. */
export async function sendNotice(
  io: DuoIO,
  moduleId: string,
  kind: NoticeKind,
  id: string,
  override: DuoNotice | false | undefined,
): Promise<void> {
  const to = io.partner;
  if (override === false || !to) return;
  const vars = { p: io.me.name, g: io.platform.featureTitle(moduleId) }; // the reader's partner is me
  try {
    await io.platform.notifyPartner(moduleId, {
      title: override?.title ?? fill(N[kind].title, vars),
      body: override?.body ?? fill(N[kind].body, vars),
      link: override?.link,
      kind: kind === 'hint' || kind === 'mail' ? 'gift' : 'info',
      key: noticeKey(moduleId, kind, id, to.id),
    });
  } catch (err) {
    warnDev('a notice could not be sent', err);
  }
}

/** Remove the notice of this kind that is addressed to me. */
export async function clearMyNotice(io: DuoIO, moduleId: string, kind: NoticeKind, id: string): Promise<void> {
  try {
    await io.platform.clearNotice(noticeKey(moduleId, kind, id, io.me.id));
  } catch (err) {
    warnDev('a notice could not be cleared', err);
  }
}
