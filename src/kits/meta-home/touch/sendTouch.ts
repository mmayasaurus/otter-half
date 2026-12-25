// The default touch engine, joined to the platform, and the hooks that read it (spec 4.4).
import { useSyncExternalStore } from 'react';
import { COLL, HOME_PREF } from '../config';
import { createTouchEngine, normalizeFloat, touchDayId, tv } from '../logic';
import type { TouchEngine } from '../logic';
import { getPref, setPref } from '@/core/prefs';
import { port } from '../port';
import type { HomePort } from '../port';
import type { DayKey, FloatDoc, IncomingTouch, TouchDayDoc, TouchId, TouchMsg, TouchStatus } from '../types';
import { played } from './played';
import { arrive, earn, floatShown, fly, gesture, incoming } from './stage';
import { buzzReceipt, buzzSend, IN_VOLUME, OUT_VOLUME, playCall } from './touchSound';

/** A write or a notice that could not even be queued on this phone: worth a console line, never a broken tap. */
export function report(what: string): (err: unknown) => void {
  return (err) => console.warn(`[meta-home] ${what} failed`, err);
}

export function partnerHere(): boolean {
  const p = port();
  const partner = p.partner();
  if (!partner || !p.partnerOnline()) return false;
  return normalizeFloat(partner.id, p.db.get<FloatDoc>(COLL.float, partner.id))?.veil !== true;
}

/** My quiet tide is on, or my presence is private. */
export function iAmVeiled(): boolean {
  const p = port();
  const quiet = p.quietUntil();
  if (quiet !== null && quiet > p.now()) return true;
  const me = p.me();
  return Boolean(me && normalizeFloat(me.id, p.db.get<FloatDoc>(COLL.float, me.id))?.veil);
}

let rewardedDay: DayKey | null = null;
/** The once-a-day note reward and stamp, and the once-ever first try. The keys make repeats free. */
function reward(day: DayKey, id: string): void {
  if (rewardedDay === day) return;
  rewardedDay = day;
  const p = port();
  p.grant('first.try', 'touch', false).then((r) => {
    if (r.shells > 0) earn(r.shells, id);
  }, report('first-touch reward'));
  p.grant('ritual.note', `touch:${day}`, true).catch(report('daily touch reward'));
  p.stampRitual().catch(report('day stamp'));
}

/** Once a day: I sent one on a day I had already received one, live just now or by the partner's own log. */
function countAnswer(p: HomePort, day: DayKey, live: boolean): void {
  if (getPref<DayKey | null>(HOME_PREF.answeredDay, null) === day) return;
  const theirs = p.db.get<TouchDayDoc>(COLL.touchdays, touchDayId(p.partner()?.id ?? '', day));
  if (!live && (theirs?.live ?? 0) + (theirs?.bottled ?? 0) === 0) return;
  setPref<DayKey | null>(HOME_PREF.answeredDay, day);
  p.bump('answered');
}

function make(p: HomePort): TouchEngine {
  rewardedDay = null;
  const dayDoc = (day: DayKey): string => touchDayId(p.me()?.id ?? '', day);
  return createTouchEngine({
    now: p.now,
    newId: p.newId,
    me: p.me,
    partner: p.partner,
    day: p.day,
    online: p.online,
    partnerHere,
    canReceive: () => (typeof document === 'undefined' || document.visibilityState === 'visible') && !iAmVeiled(),
    send: (msg: TouchMsg) => p.channel.send(msg),
    readDay: (day) => p.db.get<TouchDayDoc>(COLL.touchdays, dayDoc(day)),
    writeBottle(day, patch) {
      p.db.inc(COLL.touchdays, dayDoc(day), 'bottled', 1).catch(report('bottle count'));
      p.db.merge(COLL.touchdays, dayDoc(day), patch).catch(report('bottle'));
    },
    writeLive(day) {
      p.db.inc(COLL.touchdays, dayDoc(day), 'live', 1).catch(report('live count'));
      p.db.merge(COLL.touchdays, dayDoc(day), { from: p.me()?.id, day, updatedAt: p.now() }).catch(report('touch day'));
      p.bump('live');
    },
    notice: (n) => void p.sendTouchNotice(n).catch(report('bottle notice')),
    onSent(_touch, day, answer) {
      p.bump('sent');
      countAnswer(p, day, answer);
      reward(day, `r-${day}`);
    },
    onExchange: (day) => void p.postExchange(tv('feed.exchange.', day), day).catch(report('Wake post')),
    onOutgoing(touch, id) {
      playCall(touch, OUT_VOLUME, p.me()?.id);
      buzzSend();
      gesture('mine', touch, id);
      if (p.partner()) fly('out', touch, id);
    },
    onLanded: (touch, id) => gesture('theirs', touch, id),
    onIncoming(touch, id) {
      const here = floatShown.get();
      const partner = p.partner()?.name ?? '';
      const caption = tv(`got.${touch}.`, id, { partner });
      if (here || getPref<boolean>(HOME_PREF.touchSoundAnywhere, true)) playCall(touch, IN_VOLUME, p.partner()?.id);
      buzzReceipt(touch);
      arrive(touch, id, 'live', caption);
      if (!here) p.toast({ title: caption.replace(/\.$/, ''), link: '/', icon: TOAST_ICON[touch] });
    },
    played,
    setTimer(fn, ms) {
      const timer = setTimeout(fn, ms);
      return () => clearTimeout(timer);
    },
  });
}

const TOAST_ICON: Record<TouchId, string> = { chirp: '✨', coo: '💗', chuckle: '😄', whistle: '⭐' };

let current: { port: HomePort; engine: TouchEngine } | null = null;
/** One engine per installed platform (the app has one; the demo and the tests bring their own). */
export function touchEngine(): TouchEngine {
  const p = port();
  if (current?.port !== p) {
    current?.engine.dispose();
    current = { port: p, engine: make(p) };
  }
  return current.engine;
}

/** Send a quick touch. Resolves once its route is decided (landed, bottled, queued or just for me). */
export function sendTouch(id: TouchId): Promise<void> {
  // TouchHost keeps the touch log loaded; this covers a phone where it has not mounted. Never waited for: the
  // sound and the pose belong to the tap.
  port().db.load(COLL.touchdays).catch(report('touch log'));
  return touchEngine().send(id);
}

/** The last outgoing touch, for stamps and captions. */
export function useTouchStatus(): TouchStatus {
  const e = touchEngine();
  return useSyncExternalStore(e.subscribe, e.getStatus, e.getStatus);
}

/** The touch being heard right now, live or from a bottle. */
export function useIncomingTouch(): IncomingTouch | null {
  return incoming.use();
}
