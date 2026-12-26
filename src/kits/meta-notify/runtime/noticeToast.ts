// The toast for one bottle, and whether it may show at all right now (spec 4.4, 4.5).
import { TURN_ICON } from '../config';
import { isRead, sealedLine, viewFor } from '../logic/notice';
import { classOn } from '../logic/prefs';
import type { Platform } from '../platform';
import type { InboxStore } from '../store/inbox';
import { t } from '../strings';
import type { Notice } from '../types';
import type { ToastItem } from './toasts';

/** What it says under the preferences of this moment: "Keep it discreet" seals every bottle. */
export function noticeToast(p: Platform, inbox: InboxStore, n: Notice): ToastItem {
  const view = viewFor(n, 'toast', inbox.prefs());
  const toast: ToastItem = {
    key: `n:${n.id}`, kind: 'notice', noticeId: n.id, title: view.title ?? sealedLine(n.id), body: view.body,
    link: n.link, sealed: view.sealed, cls: n.cls, createdAt: p.now(),
  };
  if (!view.sealed) {
    if (n.cls === 'partner') toast.from = n.from;
    toast.icon = n.icon ?? p.featureIcon(n.moduleId) ?? (n.cls === 'turn' ? TURN_ICON : undefined);
  }
  return toast;
}

/**
 * The arrival rules once more, for a toast that had to wait: unresolved, unread, no quiet tide, its class still on.
 * Answers to the member's own taps are left alone.
 */
export function refreshToast(p: Platform, inbox: InboxStore, toast: ToastItem): ToastItem | null {
  if (toast.kind === 'local') return toast.announces && inbox.quietTide() ? null : toast;
  if (inbox.quietTide()) return null;
  const prefs = inbox.prefs();
  const state = inbox.state();
  const showable = (id: string): Notice | null => {
    const n = inbox.find(id);
    return n && n.resolvedAt === undefined && !isRead(n, state) && classOn(prefs, n) ? n : null;
  };
  if (toast.kind === 'summary') {
    const noticeIds = (toast.noticeIds ?? []).filter((id) => showable(id) !== null);
    return noticeIds.length === 0 ? null : { ...toast, noticeIds, title: t('toast.many', { n: noticeIds.length }) };
  }
  const n = toast.noticeId === undefined ? null : showable(toast.noticeId);
  return n && { ...noticeToast(p, inbox, n), createdAt: toast.createdAt, left: toast.left };
}
