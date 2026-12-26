// The toast queue (spec 4.5): one at a time, three waiting at most, then one summary; Undo first; holds; paused timers.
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
  /** The bottles a summary stands for. */
  noticeIds?: readonly string[];
  /** News from the kit itself rather than an answer to a tap: a quiet tide keeps it back. */
  announces?: boolean;
  /** Set when an urgent toast pushed this one aside: how long it still had. */
  left?: number;
  createdAt: number;
}

export interface ToastHooks {
  now(): number;
  later(fn: () => void, ms: number): () => void;
  duration(t: ToastItem): number;
  /**
   * The toast as it should read this moment, or null when it should not show any more. Asked again right before a toast
   * appears and whenever something changes, because minutes can pass between a bottle's arrival and its turn.
   */
  refresh(t: ToastItem): ToastItem | null;
  /** Called when a toast appears. */
  shown(t: ToastItem): void;
  summaryTitle(n: number): string;
}

/** Pushed aside with less than this left, a toast has been read and does not come back. */
const WORTH_RETURNING_MS = 1_200;

function looksAlike(a: ToastItem, b: ToastItem): boolean {
  return a.title === b.title && a.body === b.body && a.link === b.link && a.icon === b.icon && a.from === b.from && a.sealed === b.sealed;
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

  has(key: string): boolean {
    return this.visible?.key === key || this.queue.some((t) => t.key === key);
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
      this.replace(t);
      return;
    }
    const at = this.queue.findIndex((q) => q.key === t.key);
    const summary = this.queue.findIndex((q) => q.kind === 'summary');
    if (at >= 0) this.queue[at] = t;
    else if (summary >= 0 && t.kind === 'notice') this.queue[summary] = this.summaryOf([this.queue[summary]!, t]);
    else this.queue.push(t);
    this.collapse();
    this.next();
  }

  /** The answer to a tap (Undo): it shows at once. What was on screen waits behind it for the rest of its time. */
  urgent(t: ToastItem): void {
    if (this.visible?.key === t.key) {
      this.replace(t);
      return;
    }
    this.queue = this.queue.filter((q) => q.key !== t.key);
    if (this.hosts === 0 || this.holds.size > 0) {
      this.queue.unshift(t);
      return;
    }
    if (this.visible) {
      const left = this.paused ? this.remaining : this.endsAt - this.hooks.now();
      if (left >= WORTH_RETURNING_MS) this.queue.unshift({ ...this.visible, left });
    }
    this.show(t);
  }

  /** Remove one toast, on screen or waiting. */
  dismiss(key: string): void {
    this.queue = this.queue.filter((t) => t.key !== key);
    if (this.visible?.key === key) this.finish();
  }

  /** Something changed: drop what should not show any more, and bring the words of the rest up to date. */
  sweep(): void {
    this.queue = this.queue.map((t) => this.hooks.refresh(t)).filter((t) => t !== null);
    if (!this.visible) return;
    const fresh = this.hooks.refresh(this.visible);
    if (!fresh) this.finish();
    else if (!looksAlike(fresh, this.visible)) {
      this.visible = fresh;
      this.emit();
    }
  }

  hold(reason: string): () => void {
    const id = ++this.holdSeq;
    this.holds.set(id, reason);
    return () => {
      if (!this.holds.delete(id) || this.holds.size > 0) return;
      const { heldFreshMs } = NOTIFY_CONFIG.toast;
      this.queue = this.queue.filter((t) => t.action !== undefined || this.hooks.now() - t.createdAt < heldFreshMs);
      this.sweep();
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

  /**
   * More than three waiting: the bottles become one summary. The app's own feedback keeps its newest lines, and
   * a toast with a button is never dropped: its button may be the only way back.
   */
  private collapse(): void {
    const { maxQueue } = NOTIFY_CONFIG.toast;
    if (this.queue.length <= maxQueue) return;
    const buttons = this.queue.filter((t) => t.action !== undefined);
    const local = this.queue.filter((t) => t.action === undefined && t.kind === 'local');
    const bottles = this.queue.filter((t) => t.action === undefined && t.kind !== 'local');
    const out = [...buttons, ...local.slice(-(maxQueue - 1))];
    if (bottles.length === 1) out.push(bottles[0]!);
    else if (bottles.length > 1) out.push(this.summaryOf(bottles));
    this.queue = out;
  }

  private summaryOf(bottles: readonly ToastItem[]): ToastItem {
    const noticeIds = [...new Set(bottles.flatMap((t) => t.noticeIds ?? (t.noticeId === undefined ? [] : [t.noticeId])))];
    return {
      key: 'summary', kind: 'summary', title: this.hooks.summaryTitle(noticeIds.length), link: '/inbox', noticeIds,
      createdAt: this.hooks.now(),
    };
  }

  private next(): void {
    if (this.visible || this.resting || this.hosts === 0 || this.holds.size > 0) return;
    let t: ToastItem | null = null;
    while (!t && this.queue.length > 0) t = this.hooks.refresh(this.queue.shift()!);
    if (t) this.show(t);
  }

  private show(t: ToastItem): void {
    this.visible = t;
    this.startTimer(t.left ?? this.hooks.duration(t));
    if (t.left === undefined) this.hooks.shown(t); // one that comes back has had its chime
    this.emit();
  }

  /** New words for the toast on screen: its time starts again, unless a finger is holding it. */
  private replace(t: ToastItem): void {
    this.visible = t;
    if (this.paused) this.remaining = this.hooks.duration(t);
    else this.startTimer(this.hooks.duration(t));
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
