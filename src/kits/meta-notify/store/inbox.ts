// The inbox model: joins core.inbox (the store of record) with this kit's documents and my private state, and
// performs every write on them. One instance per Raft member (kit.ts).
import { COLL, CORE_INBOX, DEFAULT_PREFS, DEVICE_PREF, NOTIFY_CONFIG } from '../config';
import { extraIdFor, untaggedKey } from '../logic/ids';
import {
  addLateResolve, buildNoticeDoc, burstKey, countUnread, hydrate, isConsumed, isNamed, isRead, markOf, matchesLate, NO_MARKS,
  readExtra, readInboxItem, selectBottle, selectItems, selectWaiting, serviceCopy, staleMarks, withRead,
} from '../logic/notice';
import type { InboxItem, LateResolve, PreviousSend } from '../logic/notice';
import { ownPrefs } from '../logic/prefs';
import { dayKeyAt } from '../logic/time';
import { lintNotice, NotifyCopyError, NotifyInputError, validateNotice } from '../logic/validate';
import type { Platform, StoreDoc } from '../platform';
import { t } from '../strings';
import type {
  AcksDoc, DayKey, DeliveryState, MemberId, Notice, NoticeExtraDoc, NoticeInput, NoticeMark, NotifyPrefs,
  NotifyPrefsDoc, NotifyStateDoc,
} from '../types';

const HOUR = 3_600_000;
/** Undo shows for five seconds; several in a row can stretch that. */
const UNDO_REACH_MS = 30_000;
const INPUTS = [CORE_INBOX, COLL.notices, COLL.state, COLL.prefs, COLL.acks] as const;

/** What the screens read. Rebuilt only when a document changes. */
export interface InboxSnapshot {
  /** Mine, last 14 days, not tucked away, newest first. */
  items: Notice[];
  waiting: Notice[];
  bottle: Notice[];
  unread: number;
  /** True until this phone's cache has been read. */
  loading: boolean;
  corkedAt: number;
  bottleSeenDay: DayKey | null;
}

interface Model {
  /** Every notice of both members, by item id. */
  all: Notice[];
  mine: Notice[];
  items: Map<string, InboxItem>;
  extras: Map<string, NoticeExtraDoc>;
}

/** Fields to change in my private state; null clears one. */
export type StatePatch = { [K in Exclude<keyof NotifyStateDoc, 'v' | 'marks'>]?: NotifyStateDoc[K] | null } & {
  marks?: Record<string, object>;
};

const EMPTY: InboxSnapshot = { items: [], waiting: [], bottle: [], unread: 0, loading: true, corkedAt: 0, bottleSeenDay: null };

export class InboxStore {
  private chain: Promise<unknown> = Promise.resolve();
  private prefsChain: Promise<unknown> = Promise.resolve();
  private modelKey: unknown[] = [];
  private modelValue: Model = { all: [], mine: [], items: new Map(), extras: new Map() };
  private snapKey: unknown[] = [];
  private snap: InboxSnapshot = EMPTY;
  private prefsKey: unknown = null;
  private prefsValue: NotifyPrefs = DEFAULT_PREFS;

  constructor(private readonly p: Platform, private readonly strict: () => boolean) {}

  // ---- reading ----------------------------------------------------------------------------------------------

  subscribe = (cb: () => void): (() => void) => {
    const offs = INPUTS.map((coll) => this.p.subscribe(coll, cb));
    offs.push(this.p.subscribeSession(cb));
    return () => offs.forEach((off) => off());
  };

  /** Bring every collection this kit reads up to date. */
  async load(): Promise<void> {
    await Promise.all(INPUTS.map((coll) => this.p.load(coll)));
  }

  private model(): Model {
    const me = this.p.me()?.id ?? '';
    const raw = this.p.list(CORE_INBOX);
    const beside = this.p.list(COLL.notices);
    const key = [me, raw, beside];
    if (key.every((k, i) => k === this.modelKey[i])) return this.modelValue;
    const extras = new Map<string, NoticeExtraDoc>();
    for (const doc of beside) {
      const extra = readExtra(doc.data);
      if (extra) extras.set(extra.id, extra);
    }
    const items = new Map<string, InboxItem>();
    const all: Notice[] = [];
    for (const doc of raw) {
      const item = readInboxItem(doc);
      if (!item) continue;
      items.set(item.id, item);
      all.push(hydrate(item, extras.get(extraIdFor(item.to, item.key ?? item.id))));
    }
    this.modelKey = key;
    this.modelValue = { all, mine: all.filter((n) => n.to === me), items, extras };
    return this.modelValue;
  }

  state(): NotifyStateDoc {
    const me = this.p.me()?.id;
    const data = me ? this.p.get<NotifyStateDoc>(COLL.state, me)?.data : undefined;
    return data?.v === 1 ? { ...data, ...NO_MARKS, ...pickMarks(data) } : { v: 1, ...NO_MARKS };
  }

  private prefsDoc(): StoreDoc<NotifyPrefsDoc> | undefined {
    const me = this.p.me()?.id;
    return me ? ownPrefs(this.p.list<NotifyPrefsDoc>(COLL.prefs), me) : undefined;
  }

  prefs(): NotifyPrefs {
    const data = this.prefsDoc()?.data;
    if (data === this.prefsKey) return this.prefsValue;
    this.prefsKey = data;
    this.prefsValue = data?.v === 1
      ? {
        classes: { ...DEFAULT_PREFS.classes, ...data.classes },
        digestTime: data.digestTime ?? null,
        quietHours: { ...DEFAULT_PREFS.quietHours, ...data.quietHours },
        quietUntil: data.quietUntil ?? null,
        discreet: data.discreet === true,
        ...(data.muted ? { muted: data.muted } : {}),
      }
      : DEFAULT_PREFS;
    return this.prefsValue;
  }

  quietTide(): boolean {
    const until = this.prefs().quietUntil;
    return until !== null && until > this.p.now();
  }

  /** Every notice addressed to me, with the read state my screens use. */
  mine(): Notice[] {
    const state = this.state();
    return this.model().mine.map((n) => withRead(n, state));
  }

  find(id: string): Notice | undefined {
    return this.mine().find((n) => n.id === id);
  }

  snapshot = (): InboxSnapshot => {
    const me = this.p.me();
    if (!me) return EMPTY;
    const model = this.model();
    const now = this.p.now();
    const loading = this.p.isLoading(CORE_INBOX) || this.p.isLoading(COLL.notices);
    // The hour is in the key so that the 14-day and 7-day windows move along on a phone left open.
    const key = [model, this.p.get(COLL.state, me.id)?.data, loading, Math.floor(now / HOUR)];
    if (key.every((k, i) => k === this.snapKey[i]) && this.snap !== EMPTY) return this.snap;
    const state = this.state();
    this.snapKey = key;
    this.snap = {
      items: selectItems(model.mine, state, now).map((n) => withRead(n, state)),
      waiting: selectWaiting(model.mine).map((n) => withRead(n, state)),
      bottle: selectBottle(model.mine, state, now),
      unread: countUnread(model.mine, state),
      loading,
      corkedAt: state.bottleCorkedAt,
      bottleSeenDay: state.bottleSeenDay ?? null,
    };
    return this.snap;
  };

  delivery = (id: string): DeliveryState | null => {
    const me = this.p.me()?.id;
    const n = this.model().items.get(id);
    if (!n || !me || n.from !== me || n.to === me) return null;
    if (n.pending) return 'sending';
    const acks = this.p.get<AcksDoc>(COLL.acks, n.to)?.data;
    return acks?.v === 1 && acks.got?.[id] === n.at ? 'on-their-device' : 'on-raft';
  };

  // ---- writing ----------------------------------------------------------------------------------------------

  /** Sends and resolves run one after the other, so a repeat always sees the count before it. */
  private inOrder<T>(work: () => Promise<T>): Promise<T> {
    const run = this.chain.then(work);
    this.chain = run.catch(() => undefined); // the caller gets the error; the next call is not held up by it
    return run;
  }

  private async ready(...colls: string[]): Promise<void> {
    await Promise.all(colls.map((coll) => this.p.load(coll)));
  }

  send(input: NoticeInput): Promise<string> {
    return this.inOrder(() => this.sendNow(input));
  }

  private async sendNow(input: NoticeInput): Promise<string> {
    const me = this.p.me();
    if (!me) throw new NotifyInputError('notify.send: nobody is signed in');
    const partner = this.p.partner();
    const to = this.recipients(input.to, me.id, partner?.id ?? null);
    validateNotice(input, me.id, to);
    const words = this.lint(input, [me.name, partner?.name ?? '']);
    if (to.length === 0) return '';
    await this.ready(CORE_INBOX, COLL.notices);
    let own = '';
    let theirs = '';
    for (const member of to) {
      const id = await this.sendTo(member, me.id, words, input.to === 'both');
      if (member === me.id) own = id;
      else theirs = id;
    }
    return theirs || own;
  }

  private recipients(to: NoticeInput['to'], me: MemberId, partner: MemberId | null): MemberId[] {
    if (to === 'partner') return partner ? [partner] : [];
    if (to === 'both') return partner ? [me, partner] : [me];
    if (to === me || (partner !== null && to === partner)) return [to];
    throw new NotifyInputError(`notify.send: "${String(to)}" is not on this Raft`);
  }

  /** The nudge lint. Dev and test: throw. Production: send a plain line instead of the failing one. */
  private lint(input: NoticeInput, names: string[]): NoticeInput {
    const issues = lintNotice(input, names.filter((n) => n !== ''), this.p.raftName());
    if (issues.length === 0) return input;
    const error = new NotifyCopyError(`notify.send(${input.moduleId} ${input.kind})`, issues);
    if (this.strict()) throw error;
    console.warn(error.message);
    const { titleMany: _many, body: _body, ...rest } = input;
    return { ...rest, title: t(`fallback.${input.cls}`, { partner: names[0] }) };
  }

  private async sendTo(to: MemberId, me: MemberId, input: NoticeInput, both: boolean): Promise<string> {
    const now = this.p.now();
    const model = this.model();
    const sent: PreviousSend[] = [...model.items.values()]
      .filter((item) => item.to === to)
      .map((item) => ({ item, extra: model.extras.get(extraIdFor(item.to, item.key ?? item.id)) }));
    const tag = input.tag?.trim();
    const key = tag
      ?? burstKey(sent, { to, from: me, moduleId: input.moduleId, kind: input.kind, now })
      ?? untaggedKey(input.moduleId, input.kind, this.p.newId());
    const prev = sent.find((s) => s.item.key === key) ?? null;
    // News for both of us is written by whichever phone notices first; the other phone's copy is the same news.
    if (prev && both && input.cls === 'app' && tag !== undefined
      && hydrate(prev.item, prev.extra).title === input.title) return prev.item.id;

    const doc = buildNoticeDoc(prev, input, { me, to, key, id: extraIdFor(to, key), now });
    const words = serviceCopy(doc, input);
    // The kit's document goes first, so the item never reaches a phone without it.
    await this.p.set(COLL.notices, doc.id, doc);
    const id = await this.p.sendItem(to === me ? 'me' : 'partner', {
      feature: input.moduleId, title: words.title, body: words.body, link: input.link, kind: words.kind, key,
    });
    return id ?? '';
  }

  resolve(x: string, who: 'me' | 'partner' | 'both'): Promise<void> {
    return this.inOrder(async () => {
      const me = this.p.me()?.id;
      const partner = this.p.partner()?.id;
      if (!me || !x) return;
      await this.ready(CORE_INBOX, COLL.notices);
      const targets = who === 'both' ? [me, partner] : [who === 'me' ? me : partner];
      for (const to of targets) {
        if (!to) continue;
        const found = this.model().all.filter((n) => n.to === to && isNamed(n, x));
        if (found.length === 0) {
          const late = this.p.getPref<LateResolve[]>(DEVICE_PREF.lateResolves, []);
          this.p.setPref(DEVICE_PREF.lateResolves, addLateResolve(late, { x, to, at: this.p.now() }));
        }
        for (const n of found) if (n.resolvedAt === undefined) await this.markResolved(n);
      }
    });
  }

  isLate(n: Notice): boolean {
    return matchesLate(this.p.getPref<LateResolve[]>(DEVICE_PREF.lateResolves, []), n, this.p.now());
  }

  /** `resolvedAt` on the kit's document, and read on the item so its tile badge goes out. */
  async markResolved(n: Notice): Promise<void> {
    await this.writeResolved(n);
    await this.p.markItemRead(n.id);
  }

  private async writeResolved(n: Notice): Promise<void> {
    const item = this.model().items.get(n.id);
    if (!item) return;
    const id = extraIdFor(item.to, item.key ?? item.id);
    const extra = this.model().extras.get(id);
    const resolvedAt = this.p.now();
    if (extra && !extra.adopted && item.at <= extra.at + 10_000) {
      await this.p.merge(COLL.notices, id, { resolvedAt });
    } else {
      await this.p.set(COLL.notices, id, { v: 1, id, to: item.to, key: item.key ?? item.id, at: item.at, adopted: true, resolvedAt });
    }
  }

  /**
   * "Set adrift" by hand. The service cannot take back a read mark, and it deletes read items after a week, so that mark
   * waits until Undo is out of reach: a bottle that is brought back is as good as new.
   */
  adrift(id: string): Promise<void> {
    return this.inOrder(async () => {
      const n = this.find(id);
      if (!n || n.resolvedAt !== undefined) return;
      await this.writeResolved(n);
      this.p.later(() => {
        this.settleResolved().catch((error: unknown) => console.warn('[meta-notify]', error));
      }, UNDO_REACH_MS + 1_000);
    });
  }

  /** Read marks for my resolved bottles that have been left alone for a while. Also run at every start. */
  async settleResolved(): Promise<void> {
    const before = this.p.now() - UNDO_REACH_MS;
    const done = this.model().mine.filter((n) => n.resolvedAt !== undefined && n.resolvedAt <= before && n.readAt === undefined);
    for (const n of done) await this.p.markItemRead(n.id);
  }

  /** Undo of "set adrift". */
  unresolve(id: string): Promise<void> {
    return this.inOrder(() => this.takeBackResolve(id));
  }

  private async takeBackResolve(id: string): Promise<void> {
    const item = this.model().items.get(id);
    if (item) await this.p.merge(COLL.notices, extraIdFor(item.to, item.key ?? item.id), { resolvedAt: null });
  }

  /** Merge into my private state, dropping marks that no longer say anything. */
  async patchState(patch: StatePatch): Promise<void> {
    const me = this.p.me()?.id;
    if (!me) return;
    await this.ready(COLL.state);
    const state = this.state();
    const marks: Record<string, object | null> = {};
    if (!this.p.isLoading(CORE_INBOX) && this.model().items.size > 0) {
      const after = { ...state, seenThrough: patch.seenThrough ?? state.seenThrough };
      for (const id of staleMarks(this.model().mine, after)) marks[id] = null;
    }
    Object.assign(marks, patch.marks);
    await this.p.merge(COLL.state, me, { v: 1, ...patch, ...(Object.keys(marks).length > 0 ? { marks } : {}) }, { private: true });
  }

  /** Set private marks on these notices, keeping the ones they already have for this send. */
  async mark(notices: readonly Notice[], add: Omit<NoticeMark, 'a'>): Promise<void> {
    if (notices.length === 0) return;
    const old = this.state().marks;
    const marks: Record<string, object> = {};
    for (const n of notices) {
      marks[n.id] = { ...(old[n.id]?.a === n.at ? old[n.id] : { r: null, c: null, h: null, u: null }), a: n.at, ...add };
      // Read is always later than sent, so that a tap never looks like a mere glance (see viewFor).
      if (add.r !== undefined) marks[n.id] = { ...marks[n.id], r: Math.max(add.r, n.at + 1) };
    }
    await this.patchState({ marks });
  }

  /**
   * Read. An item that still waits keeps its tile badge and its place, so only my private mark says "read";
   * every other item uses the service's own read state, which clears the badge. A sealed bottle also keeps the mark:
   * it is what tells a tap from a glance.
   */
  async read(notices: readonly Notice[], consumed = false): Promise<void> {
    const state = this.state();
    const now = this.p.now();
    const waits = (n: Notice): boolean => n.actionable && n.resolvedAt === undefined;
    const toMark = notices.filter((n) => (n.sealed && markOf(n, state)?.r === undefined)
      || (waits(n) && !isRead(n, state)) || (consumed && !isConsumed(n, state)));
    if (toMark.length > 0) {
      await this.mark(toMark, { ...(consumed ? { c: 1 as const } : {}), r: now });
    }
    for (const n of notices) {
      if (!waits(n) && this.model().items.get(n.id)?.readAt === null) await this.p.markItemRead(n.id);
    }
  }

  async markRead(id: string): Promise<void> {
    const n = this.find(id);
    if (n) await this.read([n]);
  }

  /**
   * It was sent before the newest bottle I have looked at, but no phone of mine has had it before: it was written at
   * sea. My delivery marks remember the newest forty, so about anything older than those nothing is said.
   */
  landedLate(n: Notice): boolean {
    const me = this.p.me()?.id;
    const state = this.state();
    if (n.cls === 'app' || n.from === n.to || n.resolvedAt !== undefined || n.at > state.seenThrough) return false;
    if (markOf(n, state) !== undefined || this.model().items.get(n.id)?.readAt != null) return false;
    const got = (me ? this.p.get<AcksDoc>(COLL.acks, me)?.data?.got : undefined) ?? {};
    const known = Object.values(got);
    return got[n.id] !== n.at && (known.length < NOTIFY_CONFIG.acks.keep || n.at > Math.min(...known));
  }

  /** `seenThrough` does not speak for these: they are new to me. */
  async markNew(notices: readonly Notice[]): Promise<void> {
    await this.mark(notices, { u: 1 });
  }

  /** "Mark everything as seen": a look round, and the cork on today's bottle. */
  async markAllRead(): Promise<void> {
    await this.glance();
    await this.cork();
  }

  /**
   * Leaving Bottle Post: everything on this phone has been looked at. The line is drawn at the newest bottle here, never at the clock: one
   * sent this very second, or from a phone whose clock runs a little behind, is still on its way and still new. Nor
   * past the clock: a bottle dated tomorrow must not swallow today's. Today's bottle of app news keeps its lines: they
   * have no dot to settle, and only a tap or the cork is done with them.
   */
  async glance(): Promise<void> {
    const { mine } = this.model();
    const state = this.state();
    const kept = new Set(selectBottle(mine, state, this.p.now()).map((n) => n.id));
    const unread = mine.filter((n) => !(n.actionable && n.resolvedAt === undefined) && n.readAt === undefined && !kept.has(n.id));
    const seenThrough = Math.max(state.seenThrough, Math.min(newestAt(mine), this.p.now()));
    const late = Object.keys(state.marks).filter((id) => state.marks[id]?.u === 1);
    if (seenThrough > state.seenThrough || late.length > 0) {
      await this.patchState({ seenThrough, marks: Object.fromEntries(late.map((id) => [id, { u: null }])) });
    }
    for (const n of unread) await this.p.markItemRead(n.id);
  }

  /** Tuck away. A waiting item cannot be hidden, only set adrift. */
  async hide(id: string): Promise<void> {
    const n = this.find(id);
    if (!n || (n.actionable && n.resolvedAt === undefined)) return;
    await this.mark([n], { h: 1 });
    await this.p.markItemRead(id);
  }

  async unhide(id: string): Promise<void> {
    if (this.state().marks[id]) await this.patchState({ marks: { [id]: { h: null } } });
  }

  async cork(): Promise<void> {
    const lines = this.snapshot().bottle;
    if (lines.length === 0) return;
    await this.patchState({ bottleCorkedAt: Math.min(newestAt(lines), this.p.now()) }); // not the clock, as in markAllRead
    for (const n of lines) await this.p.markItemRead(n.id);
  }

  /** One save after the other: the first one may have to look for an id. */
  setPrefs(patch: Partial<NotifyPrefs>): Promise<void> {
    const run = this.prefsChain.then(() => this.savePrefs(patch));
    this.prefsChain = run.catch(() => undefined); // the caller gets the error; the next save is not held up by it
    return run;
  }

  private async savePrefs(patch: Partial<NotifyPrefs>): Promise<void> {
    const me = this.p.me()?.id;
    if (!me) return;
    await this.ready(COLL.prefs);
    const change = { ...patch, v: 1, updatedAt: this.p.now() };
    const first = { ...DEFAULT_PREFS, ...change };
    // The first save. My partner may have made a document under my id: a shared one I can see, a private one only shows
    // in the refusal. At sea nobody can tell, and a refusal after landing would lose the setting. Both take an id of my own.
    if (!this.prefsDoc() && this.p.online() && !this.p.get(COLL.prefs, me) && (await this.p.claim(COLL.prefs, me, first))) return;
    const mine = this.prefsDoc(); // looked up again: another phone of mine may have been first
    if (mine) await this.p.merge(COLL.prefs, mine.id, change, { private: true });
    else await this.p.set(COLL.prefs, `${me}.${this.p.newId()}`, first, { private: true });
  }

  async setQuietTide(hours: 1 | 4 | 24 | null): Promise<void> {
    const now = this.p.now();
    const wasOn = this.quietTide();
    await this.setPrefs({ quietUntil: hours === null ? null : now + hours * HOUR });
    // After the end time, never before it: a start without an end reads as a tide that is over.
    if (hours !== null && !wasOn) await this.patchState({ quietFrom: now });
  }

  // ---- delivery marks -----------------------------------------------------------------------------------------

  /** Say "it reached a phone" for these notices. Stores each notice's own `at`, never the time of arrival. */
  async ack(got: ReadonlyMap<string, number>): Promise<void> {
    const me = this.p.me()?.id;
    if (!me) return;
    await this.ready(COLL.acks);
    const cur = this.p.get<AcksDoc>(COLL.acks, me)?.data;
    const known = cur?.v === 1 ? cur.got ?? {} : {};
    const patch: Record<string, number | null> = {};
    for (const [id, at] of got) if (known[id] !== at) patch[id] = at;
    const tz = this.p.tz();
    if (Object.keys(patch).length === 0 && cur?.tz === tz) return;
    const all = Object.entries({ ...known, ...patch } as Record<string, number>).sort((a, b) => b[1] - a[1]);
    for (const [id] of all.slice(NOTIFY_CONFIG.acks.keep)) {
      if (id in known) patch[id] = null;
      else delete patch[id];
    }
    await this.p.merge(COLL.acks, me, { v: 1, got: patch, ...(cur?.tz === tz ? {} : { tz }) });
  }

  /** The Raft's shared day: the zone of the member with the smaller id, so both phones agree (spec 4.12). */
  raftDay(ms: number): DayKey {
    const me = this.p.me()?.id ?? '';
    const partner = this.p.partner()?.id;
    const anchor = partner !== undefined && partner < me ? partner : me;
    const tz = anchor === me ? this.p.tz() : this.p.get<AcksDoc>(COLL.acks, anchor)?.data?.tz ?? this.p.tz();
    return dayKeyAt(ms, tz);
  }

  extras(): NoticeExtraDoc[] {
    return [...this.model().extras.values()];
  }

  hasItemFor(extra: NoticeExtraDoc): boolean {
    for (const item of this.model().items.values()) {
      if (item.to === extra.to && (item.key ?? item.id) === extra.key) return true;
    }
    return false;
  }
}

function newestAt(notices: readonly Notice[]): number {
  return notices.reduce((at, n) => Math.max(at, n.at), 0);
}

function pickMarks(data: NotifyStateDoc): Pick<NotifyStateDoc, 'seenThrough' | 'marks' | 'bottleCorkedAt'> {
  return { seenThrough: data.seenThrough ?? 0, marks: data.marks ?? {}, bottleCorkedAt: data.bottleCorkedAt ?? 0 };
}

