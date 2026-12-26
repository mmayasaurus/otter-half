// One Bottle Post and one Wake for one member: the stores, the toast queue and the runtime, wired to a platform.
// The app has a single live kit; tests and the demo page make one per phone.
import { LABEL } from '@/core/copy';
import { DEVICE_PREF, NOTIFY_CONFIG } from './config';
import { isConsumed } from './logic/notice';
import type { Platform } from './platform';
import { refreshToast } from './runtime/noticeToast';
import { Runtime } from './runtime/runtime';
import { ToastQueue } from './runtime/toasts';
import { FeedStore } from './store/feed';
import { InboxStore } from './store/inbox';
import { t } from './strings';
import type { FeedItem, FeedPost, Notice, NoticeInput, ReactionId, ToastInput } from './types';

export interface NotifyApi {
  /** Write one bottle. Resolves with the notice id as soon as the local write is queued ('' in solo float). */
  send(n: NoticeInput): Promise<string>;
  /** The thing happened: turn taken, answer revealed, gift opened. Default target: my own item. */
  resolve(tagOrId: string, o?: { for?: 'me' | 'partner' | 'both' }): Promise<void>;
  /** Local only: a toast on this phone, no document. */
  toast(t: ToastInput): void;
  /** Hold toasts during an immersive or calm screen. Returns release(). */
  holdToasts(reason: string): () => void;
}

export interface FeedApi {
  post(p: FeedPost): Promise<void>;
  react(id: string, r: ReactionId | null): Promise<void>;
  /** For meta-recap: items whose first post falls in [fromMs, toMs), newest first. */
  range(fromMs: number, toMs: number): Promise<FeedItem[]>;
}

export interface Kit {
  platform: Platform;
  inbox: InboxStore;
  wake: FeedStore;
  toasts: ToastQueue;
  runtime: Runtime;
  notify: NotifyApi;
  feed: FeedApi;
  /** Says what happened to a bottle, with Undo. Several in a row share one toast, and its button brings them all back. */
  undoToast(what: PutAside, undo: () => void): void;
}

export type PutAside = 'adrift' | 'tucked';
const UNDO_KEY = 'undo';

const devBuild = (): boolean => (import.meta as { env?: { DEV?: boolean } }).env?.DEV ?? true;

/** `strict` decides whether copy that breaks the voice throws (dev, test) or is softened (production). */
export function createKit(platform: Platform, opts: { strict?: () => boolean } = {}): Kit {
  const strict = opts.strict ?? devBuild;
  const inbox = new InboxStore(platform, strict);
  const wake = new FeedStore(platform, {
    raftDay: (ms) => inbox.raftDay(ms), sendNotice: (n) => inbox.send(n), strict,
  });

  let lastChime = Number.NEGATIVE_INFINITY;
  const toasts = new ToastQueue({
    now: () => platform.now(),
    later: (fn, ms) => platform.later(fn, ms),
    duration(toast) {
      const { ms, longMs, undoMs } = NOTIFY_CONFIG.toast;
      if (platform.getPref(DEVICE_PREF.longToasts, false)) return longMs;
      return toast.action ? undoMs : ms;
    },
    refresh: (toast) => refreshToast(platform, inbox, toast),
    shown(toast) {
      const now = platform.now();
      if (now - lastChime >= NOTIFY_CONFIG.toast.chimeGapMs && !inbox.quietTide()) {
        lastChime = now;
        platform.cue(toast.sealed ? 'sealed' : 'toast');
      }
      const state = inbox.state();
      const announced = (toast.noticeIds ?? [toast.noticeId ?? '']).map((id) => inbox.find(id))
        .filter((n) => n !== undefined && !isConsumed(n, state)) as Notice[];
      if (announced.length > 0) inbox.mark(announced, { c: 1 }).catch((error: unknown) => console.warn('[meta-notify]', error));
    },
    summaryTitle: (n) => t('toast.many', { n }),
  });
  const runtime = new Runtime(platform, inbox, wake, toasts);

  let localSeq = 0;
  let aside: { what: PutAside; undo: () => void }[] = [];
  const undoToast = (what: PutAside, undo: () => void): void => {
    const batch = [...(toasts.has(UNDO_KEY) ? aside : []), { what, undo }];
    aside = batch;
    const mixed = batch.some((x) => x.what !== what);
    toasts.urgent({
      key: UNDO_KEY, kind: 'local', icon: '⛵', createdAt: platform.now(),
      title: batch.length === 1 ? t(`toast.${what}`) : t(mixed ? 'toast.aside.many' : `toast.${what}.many`, { n: batch.length }),
      action: { label: LABEL.undo, run: () => batch.forEach((x) => x.undo()) },
    });
  };

  return {
    platform, inbox, wake, toasts, runtime,
    notify: {
      send: (n) => inbox.send(n),
      resolve: (x, o) => inbox.resolve(x, o?.for ?? 'me'),
      toast: (input) => toasts.push({ ...input, key: `local:${++localSeq}`, kind: 'local', createdAt: platform.now() }),
      holdToasts: (reason) => toasts.hold(reason),
    },
    feed: {
      post: (p) => wake.post(p),
      react: (id, r) => wake.react(id, r),
      range: (from, to) => wake.range(from, to),
    },
    undoToast,
  };
}
