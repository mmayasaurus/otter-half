// The functions features call. Each forwards to the live kit, which is made on first use.
import { createKit } from './kit';
import type { FeedApi, Kit, NotifyApi } from './kit';
import { livePlatform } from './platform';
import type { ShareResolver } from './types';

let live: Kit | null = null;

export function liveKit(): Kit {
  live ??= createKit(livePlatform);
  return live;
}

export const notify: NotifyApi = {
  send: (n) => liveKit().notify.send(n),
  resolve: (tagOrId, o) => liveKit().notify.resolve(tagOrId, o),
  toast: (t) => liveKit().notify.toast(t),
  holdToasts: (reason) => liveKit().notify.holdToasts(reason),
};

export const feed: FeedApi = {
  post: (p) => liveKit().feed.post(p),
  react: (id, r) => liveKit().feed.react(id, r),
  range: (fromMs, toMs) => liveKit().feed.range(fromMs, toMs),
};

/** True while any screen holds toasts, so another kit can hold its own banners too. */
export function toastsHeld(): boolean {
  return liveKit().toasts.held();
}

/** Called by meta-push: does this device have a live push subscription right now? */
export function registerPushActive(fn: () => boolean): void {
  liveKit().runtime.setPushActive(fn);
}

/** Decides what a share-gated Wake post may say. Without one, `partnerMaySee` of `@/core/consent` is used. */
export function setShareResolver(fn: ShareResolver): void {
  liveKit().wake.setShareResolver(fn);
}

export type { FeedApi, NotifyApi };
