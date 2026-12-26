// The toast queue (spec 4.5): one at a time, three waiting at most, then one summary; holds; paused timers.
// No React and no timers of its own beyond the platform's `later`, so tests drive it with a manual clock.
import { NOTIFY_CONFIG } from '../config';
import type { NoticeClass, MemberId } from '../types';

export interface ToastItem {
  /** Same key = the same toast: a repeat replaces the words instead of queueing twice. */
  key: string;
  kind: 'notice' | 'local' | 'summary';
  title: string;
  body?: string;
  link?: string;
  icon?: string;
  /** The notice behind it, for tap, dismissal and validity. */
  noticeId?: string;
  /** Whose otter to show (partner class, unsealed). */
  from?: MemberId;
  cls?: NoticeClass;
  sealed?: boolean;
  /** A button on the toast (Undo). */
  action?: { label: string; run: () => void };
  /** Bottles a summary stands for. */
  count?: number;
  createdAt: number;
}

export interface ToastHooks {
  now(): number;
  later(fn: () => void, ms: number): () => void;
  duration(t: ToastItem): number;
  /** Still worth showing? (Its notice is unresolved and unread.) */
  valid(t: ToastItem): boolean;
  /** Called when a toast appears. */
  shown(t: ToastItem): void;
  summaryTitle(n: number): string;
}

export class ToastQueue {
  private visible: ToastItem | null = null;
  private queue: ToastItem[] = [];
  private holds = new Map<number, string>();
  private holdSeq = 0;
  private hosts = 0;
  private cancelTimer: (() => void) | null = null;
  private endsAt = 0;
  private remaining = 0;
  private paused = false;
  /** Between two toasts. */
  private resting = false;
  private readonly subs = new Set<() => void>();

  constructor(private readonly hooks: ToastHooks) {}

  /** The toast on screen, or null. Stable identity until it changes. */
  current = (): ToastItem | null => this.visible;

  waiting(): readonly ToastItem[] {
    return this.queue;
  }

  subscribe = (cb: () => void): (() => void) => {
    this.subs.add(cb);
    return () => {
      this.subs.delete(cb);
    };
  };

  /** A host that draws toasts is on screen. Without one the queue waits. */
  attach(): () => void {
    this.hosts += 1;
    this.next();
    return () => {
      this.hosts -= 1;
      if (this.hosts === 0) this.clearVisible();
    };
  }

  push(t: ToastItem): void {
    if (this.visible?.key === t.key) {
      this.visible = t;
      this.startTimer(this.hooks.duration(t));
      this.hooks.shown(t);
      this.emit();
      return;
    }
    const at = this.queue.findIndex((q) => q.key === t.key);
    if (at >= 0) this.queue[at] = t;
    else this.queue.push(t);
    this.collapse();
    this.next();
  }

  /** Remove one toast, on screen or waiting. */
  dismiss(key: string): void {
    this.queue = this.queue.filter((t) => t.key !== key);
    if (this.visible?.key === key) this.finish();
  }

  /** Drop every toast whose notice has been handled elsewhere. */
  sweep(): void {
    this.queue = this.queue.filter((t) => this.hooks.valid(t));
    if (this.visible && !this.hooks.valid(this.visible)) this.finish();
  }

  hold(reason: string): () => void {
    const id = ++this.holdSeq;
    this.holds.set(id, reason);
    return () => {
      if (!this.holds.delete(id) || this.holds.size > 0) return;
      const { heldFreshMs } = NOTIFY_CONFIG.toast;
      this.queue = this.queue.filter((t) => this.hooks.now() - t.createdAt < heldFreshMs && this.hooks.valid(t));
      this.next();
    };
  }

  held(): boolean {
    return this.holds.size > 0;
  }

  /** A finger or the focus is on the toast. */
  pause(): void {
    if (!this.visible || this.paused) return;
    this.paused = true;
    this.remaining = Math.max(0, this.endsAt - this.hooks.now());
    this.cancelTimer?.();
    this.cancelTimer = null;
  }

  resume(): void {
    if (!this.visible || !this.paused) return;
    this.startTimer(Math.max(800, this.remaining));
  }

  /** More than three waiting: the bottles become one summary. The app's own feedback keeps its newest lines. */
  private collapse(): void {
    const { maxQueue } = NOTIFY_CONFIG.toast;
    if (this.queue.length <= maxQueue) return;
    const local = this.queue.filter((t) => t.kind === 'local');
    const bottles = this.queue.filter((t) => t.kind !== 'local');
    const out = local.slice(-(maxQueue - 1));
    if (bottles.length === 1) out.push(bottles[0]!);
    else if (bottles.length > 1) {
      const count = bottles.reduce((n, t) => n + (t.count ?? 1), 0);
      out.push({ key: 'summary', kind: 'summary', title: this.hooks.summaryTitle(count), link: '/inbox', count, createdAt: this.hooks.now() });
    }
    this.queue = out;
  }

  private next(): void {
    if (this.visible || this.resting || this.hosts === 0 || this.holds.size > 0) return;
    let t = this.queue.shift();
    while (t && !this.hooks.valid(t)) t = this.queue.shift();
    if (!t) return;
    this.visible = t;
    this.startTimer(this.hooks.duration(t));
    this.hooks.shown(t);
    this.emit();
  }

  private startTimer(ms: number): void {
    this.cancelTimer?.();
    this.paused = false;
    this.endsAt = this.hooks.now() + ms;
    this.cancelTimer = this.hooks.later(() => this.finish(), ms);
  }

  private clearVisible(): void {
    this.cancelTimer?.();
    this.cancelTimer = null;
    this.paused = false;
    if (!this.visible) return;
    this.visible = null;
    this.emit();
  }

  private finish(): void {
    if (!this.visible) return;
    this.clearVisible();
    this.resting = true;
    this.hooks.later(() => {
      this.resting = false;
      this.next();
    }, NOTIFY_CONFIG.toast.gapMs);
  }

  private emit(): void {
    for (const cb of [...this.subs]) cb();
  }
}
