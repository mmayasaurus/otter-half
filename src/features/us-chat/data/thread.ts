// The thread store: month shards loaded as one contiguous run ending at the current month, merged into one
// ascending list. One instance per Raft and member, shared by every screen (spec 4.1).
import { db, now } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { COLL, OLDER_MONTHS_PER_TRIGGER, cmpId } from '../model';
import type { ChatMessage, MonthKey, Msg } from '../model';
import { isMonthKey, monthKey, nextMonth, prevMonth } from '../logic/months';
import { isOnline, people } from './env';

export interface ThreadView {
  /** ascending by id */
  messages: Msg[];
  /** loaded months, oldest first, contiguous */
  months: MonthKey[];
  /** the first load (cache, then server) has finished */
  primed: boolean;
  /** the oldest possible month is loaded */
  atBeginning: boolean;
  /** an older month that is being fetched right now */
  loading: MonthKey | null;
  /** an older month that needs a connection */
  blocked: boolean;
}

export class ThreadStore {
  private readonly first: MonthKey;
  private months: MonthKey[] = [];
  private readonly unsubs = new Map<MonthKey, () => void>();
  private readonly seen = new WeakMap<Doc<ChatMessage>, Msg>();
  private readonly listeners = new Set<() => void>();
  private byId = new Map<string, Msg>();
  private view: ThreadView | null = null;
  private primed = false;
  private loading: MonthKey | null = null;
  private blocked = false;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(createdAt: number) {
    const current = monthKey(now());
    const born = monthKey(createdAt);
    this.first = born < current ? born : current;
  }

  /** Load the current month and the one before it. Safe to call again. */
  open(): void {
    if (this.months.length) {
      this.keepCurrent();
      return;
    }
    const current = monthKey(now());
    const wanted = prevMonth(current) >= this.first ? [prevMonth(current), current] : [current];
    void Promise.all(wanted.map((m) => this.add(m))).then(() => {
      this.primed = true;
      this.changed();
    });
  }

  close(): void {
    this.unsubs.forEach((off) => off());
    this.unsubs.clear();
    this.listeners.clear();
  }

  /** The month rolls over while the app is open: keep the run ending at the current one. */
  keepCurrent(): void {
    const current = monthKey(now());
    let last = this.months.at(-1);
    while (last && last < current) {
      last = nextMonth(last);
      void this.add(last);
    }
  }

  private add(m: MonthKey): Promise<void> {
    if (!this.months.includes(m)) {
      this.months = [...this.months, m].sort(cmpId);
      this.unsubs.set(m, db.subscribe(COLL.messages(m), () => this.changed()));
      this.changed();
    }
    return db.load(COLL.messages(m));
  }

  private drop(m: MonthKey): void {
    this.unsubs.get(m)?.();
    this.unsubs.delete(m);
    this.months = this.months.filter((x) => x !== m);
  }

  private changed(): void {
    this.view = null;
    this.listeners.forEach((fn) => fn());
  }

  /** Fetch one older month. 'more' = there may be older ones; 'end' = that was the first; 'blocked' = offline. */
  private async one(): Promise<'more' | 'end' | 'blocked'> {
    const oldest = this.months[0];
    if (!oldest || oldest <= this.first) return 'end';
    const m = prevMonth(oldest);
    this.loading = m;
    this.blocked = false;
    this.changed();
    await this.add(m);
    this.loading = null;
    // Offline, load() answers with what this phone has. Nothing at all means "unknown", not "empty".
    if (!isOnline() && db.list(COLL.messages(m)).length === 0) {
      this.drop(m);
      this.blocked = true;
      this.changed();
      return 'blocked';
    }
    this.changed();
    return m <= this.first ? 'end' : 'more';
  }

  /** One at a time, so two triggers never skip a month. */
  private turn<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work, work);
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** The next older month with something in it; empty months continue by themselves, up to six. */
  loadOlder(): Promise<void> {
    return this.turn(async () => {
      for (let i = 0; i < OLDER_MONTHS_PER_TRIGGER; i++) {
        const got = await this.one();
        if (got !== 'more' || db.list(COLL.messages(this.months[0]!)).length > 0) return;
      }
    });
  }

  /** Exactly one older month (Search and the gallery pace themselves). False when there is nothing older to get. */
  loadOneOlder(): Promise<boolean> {
    return this.turn(async () => (await this.one()) === 'more');
  }

  /** Load back to a month so a message in it can be shown. Resolves true when the message is there. */
  async reach(m: MonthKey, id: string): Promise<boolean> {
    if (this.get(id)) return true;
    if (!isMonthKey(m)) return false;
    await this.turn(async () => {
      while ((this.months[0] ?? m) > m) {
        if ((await this.one()) !== 'more') return;
      }
    });
    if (!this.get(id) && this.months.includes(m)) await db.load(COLL.messages(m));
    return this.get(id) !== undefined;
  }

  get(id: string): Msg | undefined {
    this.getView();
    return this.byId.get(id);
  }

  getView = (): ThreadView => {
    if (this.view) return this.view;
    const messages: Msg[] = [];
    let sorted = true;
    for (const m of this.months) {
      for (const doc of db.list<ChatMessage>(COLL.messages(m))) {
        if (!doc.data || typeof doc.data !== 'object') continue;
        let msg = this.seen.get(doc);
        if (!msg) {
          msg = { id: doc.id, m, by: doc.createdBy, pending: doc.pending, d: doc.data };
          this.seen.set(doc, msg);
        }
        const prev = messages.at(-1);
        if (prev && prev.id > msg.id) sorted = false;
        messages.push(msg);
      }
    }
    if (!sorted) messages.sort((a, b) => cmpId(a.id, b.id));
    this.byId = new Map(messages.map((msg) => [msg.id, msg]));
    this.view = {
      messages, months: this.months, primed: this.primed, loading: this.loading, blocked: this.blocked,
      atBeginning: this.months.length > 0 && this.months[0]! <= this.first,
    };
    return this.view;
  };

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
}

let current: { key: string; store: ThreadStore } | null = null;

/** The store of the signed-in member. useThread() opens it: loading must not start in the middle of a render. */
export function threadStore(): ThreadStore {
  const { me, space } = people();
  const key = `${space.id}.${me.id}`;
  if (current?.key !== key) {
    current?.store.close();
    current = { key, store: new ThreadStore(space.createdAt) };
  }
  return current.store;
}

/** Every loaded message, or none when Chat has not been opened in this session (the home widget). */
export function loadedMessages(): Msg[] {
  const { me, space } = people();
  return current?.key === `${space.id}.${me.id}` ? current.store.getView().messages : [];
}
