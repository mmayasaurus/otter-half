// The part that lives while ToastHost is mounted (spec 4.5 to 4.10, 4.13): arrivals, launch and resume routing,
// delivery marks, the end of a quiet tide, the digest-time toast and the daily tidy.
import { COLL, CORE_INBOX, DEVICE_PREF, NOTIFY_CONFIG } from '../config';
import { arrivalOf } from '../logic/arrival';
import { pickLaunchTarget, samePlace, takeNoticeParam } from '../logic/launch';
import { isConsumed, isRead } from '../logic/notice';
import { classOn } from '../logic/prefs';
import { orphanExtras, settledMoments } from '../logic/prune';
import { dayKeyAt, nextTimeOfDay } from '../logic/time';
import type { Platform } from '../platform';
import type { FeedStore } from '../store/feed';
import type { InboxStore } from '../store/inbox';
import { t } from '../strings';
import type { Notice } from '../types';
import { noticeToast } from './noticeToast';
import type { ToastQueue } from './toasts';

/** After a return to the app, how long to let the inbox catch up before deciding where to go. */
const RESUME_SETTLE_MS = 300;

export class Runtime {
  private users = 0;
  private offs: (() => void)[] = [];
  private timers = new Map<string, () => void>();
  private seen = new Map<string, number>();
  private acks = new Map<string, number>();
  private booted = false;
  private run = 0;
  private hiddenAt: number | null = null;
  private hiddenArrivals: Notice[] = [];
  private explicit: string | null = null;
  private pushActive: () => boolean = () => false;

  constructor(
    private readonly p: Platform,
    private readonly inbox: InboxStore,
    private readonly feed: FeedStore,
    private readonly toasts: ToastQueue,
  ) {}

  setPushActive(fn: () => boolean): void {
    this.pushActive = fn;
  }

  /** Counted, so a double mount (React strict mode) starts one runtime. Returns stop(). */
  start(): () => void {
    this.users += 1;
    if (this.users === 1) this.begin();
    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      this.users -= 1;
      if (this.users === 0) this.end();
    };
  }

  private begin(): void {
    const run = ++this.run;
    this.booted = false;
    this.hiddenAt = this.p.foreground() ? null : this.p.now();
    this.offs = [
      this.inbox.subscribe(() => this.onChange()),
      this.p.onVisibility((visible) => this.onVisibility(visible)),
    ];
    this.takeExplicit();
    void this.boot(run);
  }

  private end(): void {
    this.run += 1;
    for (const off of this.offs) off();
    for (const cancel of this.timers.values()) cancel();
    this.offs = [];
    this.timers.clear();
  }

  /** One named timer at a time. */
  private later(name: string, ms: number, fn: () => void): void {
    this.timers.get(name)?.();
    this.timers.set(name, this.p.later(() => {
      this.timers.delete(name);
      fn();
    }, ms));
  }

  private cancel(name: string): void {
    this.timers.get(name)?.();
    this.timers.delete(name);
  }

  private guard(work: Promise<unknown>): void {
    // Housekeeping must never break the screen it runs beside; a refused write is reported by the SDK itself.
    work.catch((error: unknown) => console.warn('[meta-notify]', error));
  }

  private async boot(run: number): Promise<void> {
    await this.inbox.load();
    if (run !== this.run) return;
    if (this.explicit !== null) {
      this.openExplicit();
      if (this.explicit !== null) this.awaitExplicit(); // also one that a remount of the host cut short
    } else this.route(null);
    this.booted = true;
    const late = this.inbox.mine().filter((n) => this.note(n) && this.inbox.landedLate(n));
    this.guard(this.inbox.markNew(late).then(() => this.readHere()));
    this.flushSoon();
    this.onForeground();
    this.guard(this.inbox.settleResolved());
    this.later('prune', NOTIFY_CONFIG.prune.delayMs, () => this.guard(this.tidy()));
  }

  // ---- arrivals -------------------------------------------------------------------------------------------------

  /** First sight of this send of a notice: queue its delivery mark, apply a resolve that came early. */
  private note(n: Notice): boolean {
    if (this.seen.get(n.id) === n.at) return false;
    this.seen.set(n.id, n.at);
    if (n.from !== n.to) this.acks.set(n.id, n.at);
    if (n.resolvedAt === undefined && this.inbox.isLate(n)) {
      this.guard(this.inbox.markResolved(n));
      return false;
    }
    return true;
  }

  private onChange(): void {
    this.toasts.sweep();
    if (!this.booted) return;
    if (this.explicit !== null) this.openExplicit();
    const fresh = this.inbox.mine().filter((n) => this.note(n)).sort((a, b) => a.at - b.at);
    const late = fresh.filter((n) => this.inbox.landedLate(n));
    this.flushSoon();
    const land = (n: Notice): void => {
      if (this.p.foreground()) this.arrive(n);
      else this.hiddenArrivals.push(n);
    };
    for (const n of fresh) if (!late.includes(n)) land(n);
    if (late.length > 0) this.guard(this.inbox.markNew(late).then(() => late.forEach((n) => land(this.inbox.find(n.id) ?? n))));
    this.watchTide();
    this.watchDigest();
  }

  private arrive(n: Notice): void {
    const what = arrivalOf(n, {
      me: this.p.me()?.id ?? '', now: this.p.now(), path: this.p.path(), prefs: this.inbox.prefs(), state: this.inbox.state(),
    });
    if (what === 'here') this.guard(this.inbox.read([n], true));
    else if (what === 'toast') this.showToast(n);
  }

  private showToast(n: Notice): void {
    this.toasts.push(noticeToast(this.p, this.inbox, n));
  }

  private flushSoon(): void {
    if (this.acks.size === 0 || this.timers.has('acks')) return;
    this.later('acks', NOTIFY_CONFIG.acks.debounceMs, () => {
      const got = new Map(this.acks);
      this.acks.clear();
      this.guard(this.inbox.ack(got));
    });
  }

  // ---- launch and resume --------------------------------------------------------------------------------------------

  /** The screen changed. A `?n=` from a tapped notification is honoured wherever it turns up. */
  onLocation(): void {
    if (this.users === 0) return;
    this.takeExplicit();
    if (!this.booted) return;
    if (this.explicit !== null) {
      this.openExplicit();
      return;
    }
    this.readHere();
  }

  /** Being on a bottle's own screen reads it: by going there, by opening the app there, or by coming back to it. */
  private readHere(): void {
    if (this.explicit !== null || !this.p.foreground()) return;
    const state = this.inbox.state();
    const path = this.p.path();
    const here = this.inbox.mine().filter((n) =>
      n.resolvedAt === undefined && !isRead(n, state) && samePlace(path, n.link));
    if (here.length > 0) this.guard(this.inbox.read(here, true));
  }

  private takeExplicit(): void {
    const found = takeNoticeParam(this.p.path());
    if (!found) return;
    this.explicit = found.id;
    this.p.go(found.rest, { replace: true });
    if (this.booted) this.awaitExplicit(); // else `boot` does, once it has looked: a slow start is not a missing bottle
  }

  /** The bottle may still be on its way. If it does not come, Bottle Post is the place to look. */
  private awaitExplicit(): void {
    this.later('explicit', NOTIFY_CONFIG.launch.explicitWaitMs, () => {
      if (this.explicit === null) return;
      this.explicit = null;
      this.p.go('/inbox');
    });
  }

  private openExplicit(): void {
    const n = this.explicit === null ? undefined : this.inbox.find(this.explicit);
    if (!n) return; // still on its way: tried again on every change until the wait is over
    this.explicit = null;
    this.cancel('explicit');
    this.open(n);
  }

  /** Tap: read, handled, and off to its screen. */
  open(n: Notice): void {
    this.toasts.dismiss(`n:${n.id}`);
    this.guard(this.inbox.read([n], true));
    if (!samePlace(this.p.path(), n.link)) this.p.go(n.link);
  }

  private route(hiddenMs: number | null): void {
    const state = this.inbox.state();
    const plan = pickLaunchTarget({
      candidates: this.inbox.mine().filter((n) =>
        n.resolvedAt === undefined && !isRead(n, state) && !isConsumed(n, state) && !this.inbox.isLate(n)),
      path: this.p.path(), now: this.p.now(), hiddenMs, quietTide: this.inbox.quietTide(), pushActive: this.pushActive(),
    });
    if (plan.action === 'none' || !plan.target) return;
    for (const n of plan.consume) this.note(n);
    const { target } = plan;
    if (plan.action === 'here') this.guard(this.inbox.read([target], true));
    else {
      const others = plan.consume.filter((n) => n !== target);
      if (others.length > 0) this.guard(this.inbox.mark(others, { c: 1 }));
      if (plan.action === 'navigate') this.open(target);
      else if (classOn(this.inbox.prefs(), target)) this.showToast(target);
    }
  }

  private onVisibility(visible: boolean): void {
    if (!visible) {
      this.hiddenAt = this.p.now();
      this.cancel('resume');
      return;
    }
    const hiddenMs = this.hiddenAt === null ? 0 : this.p.now() - this.hiddenAt;
    this.hiddenAt = null;
    if (!this.booted) return;
    this.later('resume', RESUME_SETTLE_MS, () => {
      const missed = this.hiddenArrivals;
      this.hiddenArrivals = [];
      if (hiddenMs < NOTIFY_CONFIG.launch.minHiddenMs) for (const n of missed) this.arrive(this.inbox.find(n.id) ?? n);
      else if (this.explicit === null) this.route(hiddenMs);
      this.readHere();
      this.onForeground();
    });
  }

  private onForeground(): void {
    const today = dayKeyAt(this.p.now(), this.p.tz());
    if (this.p.foreground() && this.inbox.state().lastForegroundDay !== today) {
      this.guard(this.inbox.patchState({ lastForegroundDay: today }));
    }
    this.guard(this.inbox.ack(new Map())); // publishes this phone's time zone when it changed
    this.watchTide();
    this.watchDigest();
  }

  // ---- quiet tide and the daily bottle ---------------------------------------------------------------------------------

  private watchTide(): void {
    const until = this.inbox.prefs().quietUntil;
    const now = this.p.now();
    if (until !== null && until > now) {
      this.later('tide', until - now, () => this.watchTide());
      return;
    }
    this.cancel('tide');
    const from = this.inbox.state().quietFrom;
    if (from === undefined || !this.p.foreground() || this.tideClosing) return;
    this.tideClosing = true;
    const state = this.inbox.state();
    const landed = this.inbox.mine().filter((n) =>
      n.cls !== 'app' && n.at >= from && (until === null || n.at <= until) && n.resolvedAt === undefined && !isRead(n, state)).length;
    if (landed > 0) this.localToast('tide', t('toast.quiet', { n: landed }), '/inbox', '🌙');
    this.guard(this.inbox.patchState({ quietFrom: null }).finally(() => {
      this.tideClosing = false;
    }));
  }

  private tideClosing = false;

  private watchDigest(): void {
    const time = this.inbox.prefs().digestTime;
    if (time === null) {
      this.cancel('digest');
      return;
    }
    const now = this.p.now();
    this.later('digest', nextTimeOfDay(now, this.p.tz(), time) - now, () => {
      const today = dayKeyAt(this.p.now(), this.p.tz());
      if (this.p.foreground() && !this.inbox.quietTide() && this.inbox.snapshot().bottle.length > 0
        && this.inbox.state().digestToastDay !== today) {
        this.localToast('daily', t('toast.daily'), '/inbox', '🍾');
        this.guard(this.inbox.patchState({ digestToastDay: today }));
      }
      this.watchDigest();
    });
  }

  private localToast(key: string, title: string, link: string, icon: string): void {
    this.toasts.push({ key, kind: 'local', announces: true, title, link, icon, createdAt: this.p.now() });
  }

  // ---- the daily tidy -----------------------------------------------------------------------------------------------------

  /** Once per device per day, online and in the foreground. */
  async tidy(): Promise<void> {
    const me = this.p.me()?.id;
    const now = this.p.now();
    const today = dayKeyAt(now, this.p.tz());
    if (!me || !this.p.online() || !this.p.foreground()) return;
    if (this.p.getPref<string>(DEVICE_PREF.lastPruneDay, '') === today) return;
    this.p.setPref(DEVICE_PREF.lastPruneDay, today);
    await Promise.all([this.p.load(CORE_INBOX), this.p.load(COLL.notices), this.p.load(COLL.moments)]);
    await this.p.sweepItems();
    const orphans = orphanExtras(this.inbox.extras(), (e) => this.inbox.hasItemFor(e), me, now);
    for (const id of orphans) await this.p.del(COLL.notices, id);
    const room = NOTIFY_CONFIG.prune.maxDeletesPerRun - orphans.length;
    for (const m of settledMoments(this.feed.moments(), now, room)) await this.feed.remove(m);
  }
}
