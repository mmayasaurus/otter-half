// The notice pipeline inside the Raft's Durable Object (spec 4.8, 4.10 to 4.13): settle, decide, ring, hold, release
// as one bundle, the daily bottle, retries. It never calls the alarm API itself; it asks its host for a time.
import { PUSH_CONFIG } from './config';
import { NEW_DIGEST, decide, decideDigest, weekOf } from './decide';
import type { Verdict } from './decide';
import type { BuiltPush } from './payload';
import { COLL, badgeCount, bottleOf, isPrefsIdOf, num, ownPrefsOf, prefsOver, rec, toNotice } from './notice';
import { buildPush, firstFit, fitPayload, nextTrim, topicFor } from './payload';
import type { MemberRow, PendingRow, PushCount, PushStore, RetryRow, SubStore } from './store';
import { UNUSABLE_KEYS } from './types';
import type { NotifyLogic, NotifyPrefs, PushItem, PushNotice, PushPayload, PushSubRow, RecipientState, SendOpts, SendResult } from './types';

/** Everything the pipeline needs from the world. RaftRoom implements it; the tests fake it. */
export interface PushHost {
  spaceId: string;
  now(): number;
  members(): { id: string; name: string }[];
  /**
   * A document's data by the Raft's own privacy rule: only what `viewer` can read in the app. Null when it is missing,
   * deleted, or the partner's and private or still sealed. A push never knows more than the member it is for.
   */
  getDoc(coll: string, id: string, viewer: string): unknown;
  /** The same for a whole collection; what the viewer cannot read is left out. */
  listDocs(coll: string, viewer: string): { id: string; data: unknown }[];
  isForeground(memberId: string): boolean;
  store: PushStore;
  subs: SubStore;
  /** Null when the VAPID variables are missing: nothing is ever sent then. */
  send: ((sub: PushSubRow, payload: PushPayload, o: SendOpts) => Promise<SendResult>) | null;
  /** The host keeps the earliest of all requested times. */
  requestAlarm(atMs: number): void;
  newId(): string;
  /** The app's origin, for the links in a push. */
  origin: string;
}

/** For the host's isForeground: a socket counts only while its last `fg: true` is fresh. */
export function isFreshForeground(socket: { fg?: boolean; fgAt?: number }, nowMs: number): boolean {
  return socket.fg === true && typeof socket.fgAt === 'number' && nowMs - socket.fgAt <= PUSH_CONFIG.fgStaleMs;
}

const SYSTEM_COUNT: PushCount = { touch: 0, turn: 0, system: 1 };

const kindOf = (item: PushItem): string =>
  item.type === 'notice' ? item.notice.kind : item.type === 'bundle' ? `bundle.${item.why}` : item.type;

function countOf(item: PushItem): PushCount {
  if (item.type === 'digest' || item.type === 'farewell') return SYSTEM_COUNT;
  const notices = item.type === 'notice' ? [item.notice] : item.notices;
  const turn = notices.some((n) => n.cls === 'turn') ? 1 : 0;
  return { touch: notices.some((n) => n.cls === 'partner' && n.kind.startsWith('touch.')) ? 1 : 0, turn, system: turn };
}

const noticesOf = (item: PushItem): readonly PushNotice[] =>
  item.type === 'notice' ? [item.notice] : item.type === 'bundle' ? item.notices : [];

/** `retryAt` is set when it is worth one more try. `tried` is false when nothing was sent because the service is silent. */
interface Delivered { status: number; retryAt: number | null; tried: boolean }

interface Phones {
  /** Rows that can take a push right now. */
  usable: PushSubRow[];
  /** Every phone of the member was told to wait: when the first of them may ring again. */
  backAt: number | null;
  tz: string;
}

const ok = (status: number): boolean => status === 200 || status === 201 || status === 202;

/** Whichever comes first: one of them is done, or the time is up. */
async function firstOf(work: Promise<void>[], ms: number): Promise<void> {
  let cancel = (): void => undefined;
  const time = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    cancel = () => clearTimeout(timer);
  });
  await Promise.race([...work, time]);
  cancel();
}

export class PushDispatcher {
  private running: Promise<void> | null = null;
  private stopped = false;
  /** Push services that let a request run into its time limit, and until when they are left alone. */
  private readonly silent = new Map<string, number>();

  constructor(private readonly host: PushHost, private readonly logic: NotifyLogic) {}

  // ---- hooks -----------------------------------------------------------------------------------------------

  /** After every committed write. What the document says is read when it is needed, as its reader may see it. */
  onDocChange(coll: string, id: string): void {
    if (coll === COLL.inbox || coll === COLL.extras) this.intake(id);
    else if (coll === COLL.prefs) for (const m of this.host.members()) if (isPrefsIdOf(id, m.id)) this.planDigest(m.id);
  }

  onForeground(memberId: string, on: boolean): void {
    if (!on) return;
    const m = this.host.store.member(memberId);
    this.host.store.dropWaitingOf(memberId); // they are looking at the tray now
    this.host.store.saveMember({
      ...m,
      lastFgAt: this.host.now(),
      digest: m.digest ? { ...m.digest, unopenedRun: 0, farewellSent: false } : null,
    });
  }

  /** A phone registered, changed zone or left: the next daily slot depends on it. */
  async onSubscriptionsChanged(memberId: string): Promise<void> {
    const newest = (await this.host.subs.of(this.host.spaceId, memberId))[0];
    if (this.stopped) return;
    this.host.store.saveMember({ ...this.host.store.member(memberId), tz: newest?.tz ?? null });
    this.planDigest(memberId);
  }

  async onMemberGone(memberId: string): Promise<void> {
    this.host.store.forgetMember(memberId);
    await this.host.subs.dropMember(this.host.spaceId, memberId);
  }

  nextAlarmAt(): number | null {
    return this.host.store.nextAt();
  }

  /** The member's own recent decisions, for GET /api/push/debug. */
  recent(memberId: string): ReturnType<PushStore['logOf']> {
    return this.host.store.logOf(memberId);
  }

  onAlarm(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    // Sending yields to other events; a second alarm must not walk the same rows meanwhile.
    this.running ??= this.sweep().then(
      () => this.rest(PUSH_CONFIG.minAlarmGapMs),
      (err: unknown) => {
        this.rest(PUSH_CONFIG.stall.firstMs);
        throw err;
      },
    ).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /** Never asks for a time that has passed: whatever keeps failing must not spin. */
  private rest(atLeastMs: number): void {
    if (this.stopped) return;
    const next = this.nextAlarmAt();
    if (next !== null) this.host.requestAlarm(Math.max(next, this.host.now() + atLeastMs));
  }

  /**
   * The Raft is being deleted, perhaps in the middle of a sweep. A request that is on its way cannot be called back;
   * after it nothing is sent, read, written or asked for any more. There is no way back: a new Raft gets a new one.
   */
  stop(): void {
    this.stopped = true;
    this.host.store.close();
  }

  // ---- intake ----------------------------------------------------------------------------------------------

  /** The bottle as its recipient can read it. Null when it is not for this member, or hidden from them. */
  private notice(id: string, memberId: string): PushNotice | null {
    const n = toNotice(id, this.host.getDoc(COLL.inbox, id, memberId), this.host.getDoc(COLL.extras, id, memberId));
    return n?.to === memberId ? n : null;
  }

  /** Gone, settled or already opened: nothing left to ring about. */
  private static open(n: PushNotice | null): n is PushNotice {
    return n !== null && n.resolvedAt === undefined && n.readAt === undefined;
  }

  private intake(id: string): void {
    const { store } = this.host;
    const n = this.host.members().map((m) => this.notice(id, m.id)).find((x) => x !== null) ?? null;
    if (!PushDispatcher.open(n)) {
      store.dropPending(id);
      store.dropHeld(id);
      return;
    }
    const now = this.host.now();
    if (n.to === n.from || now - n.at > PUSH_CONFIG.maxIntakeAgeMs) return;
    // One verdict per send: a later edit of the same bottle (a read mark, the extra landing second) is not news.
    const seen = store.seenAt(id);
    if (seen !== null && n.at <= seen) return;
    store.markSeen(id, n.at);
    store.addPending(id, n.to, n.at, now);
    this.host.requestAlarm(now + PUSH_CONFIG.settleMs);
  }

  // ---- the alarm -------------------------------------------------------------------------------------------

  /**
   * The members side by side: a push service that keeps one of them waiting is no reason for the other to wait. The
   * host has one alarm at a time, so while a lane is busy this one also looks after what falls due for the others.
   */
  private async sweep(): Promise<void> {
    const { store } = this.host;
    const began = this.host.now();
    const until = began + PUSH_CONFIG.sweepMs;
    const lanes = new Map<string, Promise<void>>();
    /** Served in this sweep, and from when on again: rows that stay due must not spin. */
    const again = new Map<string, number>();
    const problems: unknown[] = [];
    const serve = (): void => {
      const now = this.host.now();
      if (this.stopped || problems.length > 0 || now >= until) return;
      try {
        for (const m of store.dueMembers(now)) {
          if (lanes.has(m) || now < (again.get(m) ?? 0)) continue;
          lanes.set(m, this.sweepOf(m, until).catch((err: unknown) => void problems.push(err)).then(() => {
            lanes.delete(m);
            again.set(m, this.host.now() + PUSH_CONFIG.minAlarmGapMs);
          }));
        }
      } catch (err) {
        problems.push(err);
      }
    };
    for (serve(); lanes.size > 0; serve()) await firstOf([...lanes.values()], PUSH_CONFIG.minAlarmGapMs);
    if (this.stopped) return;
    if (problems.length > 0) throw problems[0];
    store.forgetSeenBefore(began - PUSH_CONFIG.maxIntakeAgeMs);
  }

  private async sweepOf(memberId: string, until: number): Promise<void> {
    const { store } = this.host;
    const now = this.host.now();
    const each = <T>(rows: readonly T[], name: (row: T) => string, work: (row: T) => Promise<void>, postpone: (row: T, at: number, fails: number) => void) =>
      this.each(until, rows, name, work, postpone);
    await each(store.dueRetries(memberId, now), (r) => `retry:${r.id}`, (r) => this.retry(r), (r, at) => store.postponeRetry(r.id, at));
    if (this.stopped) return;
    await each(store.duePending(memberId, now), (p) => `pending:${p.noticeId}`, (p) => this.settle(p), (p, at) => store.postponePending(p.noticeId, at));
    if (this.stopped) return;
    const me = [memberId];
    await each(store.dueHeld(memberId, now).length > 0 ? me : [], (m) => `held:${m}`, (m) => this.release(m), (m, at) => store.postponeHeld(m, now, at));
    if (this.stopped) return;
    await each((store.member(memberId).nextDigestAt ?? Infinity) <= now ? me : [], (m) => `digest:${m}`, (m) => this.digest(m), (m, at, fails) => {
      // A bottle for half past six is no bottle for ten: after half an hour the slot is given up.
      if (fails >= PUSH_CONFIG.stall.digestTries) this.planDigest(m);
      else store.saveMember({ ...store.member(m), nextDigestAt: at });
    });
  }

  /**
   * One bad row must never stop the others. Work leaves its queue only after everything that can fail on this side has
   * been read, so a failure finds the row still there and gives it a later time. Rows not reached by `until` stay due.
   */
  private async each<T>(until: number, rows: readonly T[], name: (row: T) => string, work: (row: T) => Promise<void>, postpone: (row: T, at: number, fails: number) => void): Promise<void> {
    const { store } = this.host;
    const { firstMs, maxMs } = PUSH_CONFIG.stall;
    for (const row of rows) {
      if (this.stopped || this.host.now() >= until) return;
      try {
        await work(row);
        store.unstall(name(row));
      } catch (err) {
        if (this.stopped) return; // the Raft went away under this row
        console.warn('push.sweep', err instanceof Error ? err.message : err);
        const now = this.host.now();
        const fails = store.stall(name(row), now);
        postpone(row, now + Math.min(maxMs, firstMs * 2 ** Math.min(fails - 1, 10)), fails);
      }
    }
  }

  private async phonesOf(memberId: string): Promise<Phones> {
    const all = await this.host.subs.of(this.host.spaceId, memberId);
    const now = this.host.now();
    const usable: PushSubRow[] = [];
    let backAt: number | null = null;
    for (const row of this.host.send ? all : []) {
      if (row.backoff_until === null || row.backoff_until <= now) usable.push(row);
      else backAt = Math.min(backAt ?? row.backoff_until, row.backoff_until);
    }
    return { usable, backAt: usable.length > 0 ? null : backAt, tz: all[0]?.tz ?? this.host.store.member(memberId).tz ?? 'UTC' };
  }

  private prefs(memberId: string): NotifyPrefs {
    const others = this.host.members().filter((m) => m.id !== memberId);
    const othersSee = new Set(others.flatMap((m) => this.host.listDocs(COLL.prefs, m.id).map((d) => d.id)));
    return prefsOver(this.logic.defaultPrefs, ownPrefsOf(memberId, this.host.listDocs(COLL.prefs, memberId), othersSee));
  }

  /** Counters belong to the recipient's day; a new day starts them at zero. */
  private memberToday(memberId: string, tz: string): MemberRow {
    const m = this.host.store.member(memberId);
    const day = this.logic.dayKeyAt(this.host.now(), tz);
    return m.day === day ? { ...m, tz } : { ...m, tz, day, touch: 0, turn: 0, system: 0 };
  }

  private stateOf(memberId: string, subs: Phones): RecipientState {
    const m = this.memberToday(memberId, subs.tz);
    return {
      present: this.host.isForeground(memberId),
      pushAvailable: subs.usable.length > 0 || subs.backAt !== null,
      tz: subs.tz,
      prefs: this.prefs(memberId),
      sentToday: { touch: m.touch, turn: m.turn, system: m.system },
      lastTurnPushAt: m.lastTurnPushAt,
    };
  }

  /** The send of this bottle that the recipient's phone last said it has. */
  private ackedAt(n: PushNotice): number | undefined {
    return num(rec(rec(this.host.getDoc(COLL.acks, n.to, n.to))?.got)?.[n.id]);
  }

  /**
   * Someone seems to be looking, but this send is not acknowledged yet: wait until a phone that is awake would have
   * answered to the newest send. An answer to an earlier send since the wait began shows that it is awake and starts
   * the wait anew; without one it ends after `maxAckWaitMs`, however often the bottle is sent again.
   */
  private waitForAck(row: PendingRow, n: PushNotice, now: number): boolean {
    const awake = (this.ackedAt(n) ?? -Infinity) >= row.firstAt;
    const since = awake ? now : row.since;
    const newest = row.sentAt + PUSH_CONFIG.settleMs + PUSH_CONFIG.ackWaitMs;
    let until = Math.min(newest, since + PUSH_CONFIG.maxAckWaitMs);
    if (row.stage !== 1) until = Math.max(until, now + PUSH_CONFIG.ackWaitMs); // the first look always waits
    if (until <= now) return false;
    this.host.store.waitForAck(n.id, until, since, awake ? n.at : row.firstAt);
    return true;
  }

  /** So many other bottles of the partner rang in the last hour that this one is only kept. */
  private overLimit(n: PushNotice): boolean {
    const { bottles, windowMs } = PUSH_CONFIG.partnerLimit;
    return n.cls === 'partner' && this.host.store.rungSince(n.to, n.id, this.host.now() - windowMs) >= bottles;
  }

  private log(memberId: string, kind: string, how: string, reason: string, statuses: number[] | null = null): void {
    this.host.store.log({ at: this.host.now(), memberId, kind, how, reason, statuses: statuses?.length ? statuses.join(',') : null });
  }

  private async settle({ noticeId: id, memberId }: PendingRow): Promise<void> {
    const { store } = this.host;
    const phones = await this.phonesOf(memberId);
    const row = store.pending(id); // as it is now: the bottle may have been settled or sent again meanwhile
    if (!row) return;
    const n = this.notice(id, memberId);
    const now = this.host.now();
    if (!PushDispatcher.open(n) || (row.stage === 2 && now - row.since > PUSH_CONFIG.maxHoldMs)) {
      store.dropPending(id);
      return;
    }
    const state = this.stateOf(memberId, phones);
    let v: Verdict = decide(this.logic, n, state, now);
    if (v.how === 'toast' && this.ackedAt(n) !== n.at) {
      if (this.waitForAck(row, n, now)) return;
      v = decide(this.logic, n, { ...state, present: false }, now); // the socket looks alive, the phone is not
    }
    if (v.how !== 'hold-until') store.dropHeld(id); // an earlier send may still be held: this verdict covers it
    if (v.how === 'push-now' && phones.backAt !== null) {
      store.waitForService(id, phones.backAt);
      if (row.stage !== 2) this.log(memberId, n.kind, 'hold-until', 'back-off');
      return;
    }
    store.dropPending(id);
    if (v.how === 'push-now' && this.overLimit(n)) v = { how: 'inbox-only', reason: 'hour-limit' };
    if (v.how === 'hold-until') {
      store.hold({ noticeId: id, memberId, releaseAt: v.at ?? now, reason: v.reason, heldAt: now });
      this.log(memberId, n.kind, v.how, v.reason);
    } else if (v.how === 'push-now') {
      await this.ring({ type: 'notice', notice: n }, memberId, phones.usable, v.reason);
    } else {
      this.log(memberId, n.kind, v.how, v.reason);
    }
  }

  private async release(memberId: string): Promise<void> {
    const { store } = this.host;
    const phones = await this.phonesOf(memberId);
    const now = this.host.now();
    if (this.host.isForeground(memberId)) {
      store.dropWaitingOf(memberId);
      return;
    }
    if (phones.backAt !== null) {
      store.postponeHeld(memberId, now, phones.backAt);
      return;
    }
    const state = { ...this.stateOf(memberId, phones), present: false };
    const batch: PushNotice[] = [];
    const reasons = new Set<string>();
    for (const row of store.dueHeld(memberId, now)) {
      const n = this.notice(row.noticeId, memberId);
      // Sent again a moment ago: the pending row decides about the new words.
      if (!PushDispatcher.open(n) || now - row.heldAt > PUSH_CONFIG.maxHoldMs || store.pending(row.noticeId)) {
        store.dropHeld(row.noticeId);
        continue;
      }
      const v = decide(this.logic, n, state, now);
      if (v.how === 'hold-until') {
        store.hold({ ...row, releaseAt: v.at ?? now, reason: v.reason });
        continue;
      }
      store.dropHeld(row.noticeId);
      if (v.how === 'push-now') {
        batch.push(n);
        reasons.add(row.reason);
      } else this.log(memberId, n.kind, v.how, v.reason);
    }
    const first = batch[0];
    if (!first) return;
    if (batch.length === 1) return this.ring({ type: 'notice', notice: first }, memberId, phones.usable, 'ok');
    const why = reasons.has('quiet-hours') ? 'morning' : reasons.has('quiet-tide') ? 'quiet' : 'turn';
    return this.ring({ type: 'bundle', why, notices: batch }, memberId, phones.usable, 'ok');
  }

  // ---- the daily bottle ------------------------------------------------------------------------------------

  private planDigest(memberId: string): void {
    const m = this.host.store.member(memberId);
    const prefs = this.prefs(memberId);
    const at = prefs.digestTime !== null && prefs.classes.app ? this.logic.nextTimeOfDay(this.host.now(), m.tz ?? 'UTC', prefs.digestTime) : null;
    if (at === null && m.nextDigestAt === null) return;
    this.host.store.saveMember({ ...m, nextDigestAt: at });
    if (at !== null) this.host.requestAlarm(at);
  }

  private async digest(memberId: string): Promise<void> {
    const { store } = this.host;
    const phones = await this.phonesOf(memberId);
    const now = this.host.now();
    const m = this.memberToday(memberId, phones.tz);
    store.saveMember(m);
    this.planDigest(memberId); // first, so nothing below can leave the slot due for ever
    const today = this.logic.dayKeyAt(now, phones.tz);
    const stateDoc = this.host.getDoc(COLL.state, memberId, memberId);
    const appDay = rec(stateDoc)?.lastForegroundDay;
    const fgDays = [m.lastFgAt === null ? null : this.logic.dayKeyAt(m.lastFgAt, phones.tz), typeof appDay === 'string' ? appDay : null];
    const lastForegroundDay = fgDays.filter((d): d is string => d !== null).sort().pop() ?? null;
    const awake = { ...this.stateOf(memberId, phones), present: false, pushAvailable: true };
    // News of a group they switched off is no reason to ring; it still lies in the bottle when they open the app.
    const bottle = bottleOf(this.notices(memberId), memberId, stateDoc, now)
      .filter((n) => this.logic.route(n, awake, now).reason !== 'class-off');
    const plan = decideDigest(this.logic, { ...(m.digest ?? NEW_DIGEST), lastForegroundDay }, {
      pushAvailable: phones.usable.length > 0,
      present: this.host.isForeground(memberId),
      awayUntilMs: num(rec(this.host.getDoc(COLL.away, memberId, memberId))?.untilMs) ?? null,
      tuckedIn: rec(rec(this.host.getDoc(COLL.days, today, memberId))?.tucked)?.[memberId] === true,
      nowMs: now,
      today,
      week: weekOf(today),
      bottleCount: bottle.length,
      prefs: this.prefs(memberId),
      systemSentToday: m.system,
    });
    store.saveMember({ ...store.member(memberId), digest: plan.next });
    if (plan.send === 'none') {
      this.log(memberId, 'digest', 'inbox-only', plan.gate);
      return;
    }
    await this.ring(plan.send === 'bottle' ? { type: 'digest', bottle } : { type: 'farewell' }, memberId, phones.usable, plan.gate);
  }

  // ---- sending ---------------------------------------------------------------------------------------------

  /** Every bottle this member can read. */
  private notices(memberId: string): PushNotice[] {
    const extras = new Map(this.host.listDocs(COLL.extras, memberId).map((d) => [d.id, d.data]));
    return this.host.listDocs(COLL.inbox, memberId).flatMap((d) => toNotice(d.id, d.data, extras.get(d.id)) ?? []);
  }

  /** The words and the headers, as they are at this moment. */
  private async compose(item: PushItem, memberId: string): Promise<{ payload: PushPayload; opts: SendOpts }> {
    const { payload, ttl, tag, urgency }: BuiltPush = buildPush(item, {
      origin: this.host.origin,
      badge: badgeCount(this.notices(memberId), memberId),
      discreet: this.prefs(memberId).discreet,
      partnerName: this.host.members().find((m) => m.id !== memberId)?.name ?? '',
      sealedLine: this.logic.sealedLine,
    });
    return { payload, opts: { ttl, topic: await topicFor(memberId, tag), urgency } };
  }

  private async ring(item: PushItem, memberId: string, subs: readonly PushSubRow[], reason: string): Promise<void> {
    const now = this.host.now();
    const { payload, opts } = await this.compose(item, memberId);
    const pushId = this.host.newId();
    const answers = await Promise.all(subs.map(async (sub) => ({ sub, ...(await this.deliver(sub, payload, opts)) })));
    const rang = answers.some((a) => ok(a.status));
    if (rang) this.count(memberId, item);
    const about = {
      type: item.type, ...(item.type === 'bundle' ? { why: item.why } : {}),
      notices: noticesOf(item).map(({ id, at }) => ({ id, at })),
    };
    for (const a of answers) {
      if (a.retryAt === null) continue;
      this.host.store.addRetry({
        id: `${pushId}.${a.sub.id}`, pushId, subId: a.sub.id, memberId, about, at: now, counted: rang,
        notBefore: a.retryAt, tries: a.tried ? 1 : 0, expiresAt: now + opts.ttl * 1000,
      });
    }
    this.log(memberId, kindOf(item), 'push-now', reason, answers.map((a) => a.status));
  }

  private count(memberId: string, item: PushItem): void {
    if (item.type === 'notice' && item.notice.cls === 'partner') this.host.store.rung(memberId, item.notice.id, this.host.now(), PUSH_CONFIG.partnerLimit.windowMs);
    const c = countOf(item);
    if (c.touch + c.turn + c.system === 0) return;
    const stored = this.host.store.member(memberId);
    const m = this.memberToday(memberId, stored.tz ?? 'UTC');
    this.host.store.saveMember({
      ...m, touch: m.touch + c.touch, turn: m.turn + c.turn, system: m.system + c.system,
      lastTurnPushAt: c.turn ? this.host.now() : m.lastTurnPushAt,
    });
  }

  /**
   * One push to one phone. Never throws: what goes wrong with one phone is no reason to leave out the others, and a
   * push that rang has rung, whether or not that could be written down.
   */
  private async deliver(sub: PushSubRow, payload: PushPayload, opts: SendOpts): Promise<Delivered> {
    try {
      return await this.post(sub, payload, opts);
    } catch (err) {
      if (!this.stopped) console.warn('push.send', err instanceof Error ? err.message : err);
      return { status: 0, retryAt: null, tried: true };
    }
  }

  /** Until when the push service behind this endpoint is left alone; null when it may be asked. */
  private silentUntil(endpoint: string): number | null {
    const until = this.silent.get(new URL(endpoint).host);
    return until !== undefined && until > this.host.now() ? until : null;
  }

  private async noted(write: Promise<void>): Promise<void> {
    await write.catch((err: unknown) => console.warn('push.note', err instanceof Error ? err.message : err));
  }

  /** The status table of 4.13. */
  private async post(sub: PushSubRow, payload: PushPayload, opts: SendOpts): Promise<Delivered> {
    const { subs, send } = this.host;
    if (!send || this.stopped) return { status: 0, retryAt: null, tried: false };
    const silentUntil = this.silentUntil(sub.endpoint);
    if (silentUntil !== null) return { status: 0, retryAt: silentUntil, tried: false };
    let step = firstFit(payload);
    let res = await send(sub, fitPayload(payload, step), opts);
    for (let i = 0; res.status === 413 && !this.stopped && i < PUSH_CONFIG.payload.maxTrimRetries; i++) {
      const next = nextTrim(payload, step);
      if (next === null) break;
      step = next;
      res = await send(sub, fitPayload(payload, step), opts);
    }
    const now = this.host.now();
    const { status } = res;
    const { retry } = PUSH_CONFIG;
    if (ok(status)) {
      await this.noted(subs.sent(sub.id, now));
      return { status, retryAt: null, tried: true };
    }
    if (status === 404 || status === 410) {
      await this.noted(subs.drop(sub.id)); // the phone registers again on its next health check if it still wants to
      return { status, retryAt: null, tried: true };
    }
    if (status === 429) {
      const wait = Math.min(Math.max(res.retryAfterMs ?? retry.defaultBackoffMs, retry.minBackoffMs), retry.maxBackoffMs);
      await this.noted(subs.backOff(sub.id, now + wait));
      return { status, retryAt: now + wait, tried: true };
    }
    // One request that ran into its time limit is enough: the next ones to that service would only hold up the rest.
    if (res.timedOut) this.silent.set(new URL(sub.endpoint).host, now + retry.serverErrorMs);
    // An outage says nothing about this phone, and neither does a push that is too big.
    if (status === 0 || status >= 500) return { status, retryAt: now + retry.serverErrorMs, tried: true };
    if (status === 413) return { status, retryAt: null, tried: true };
    if (status === UNUSABLE_KEYS || status === 400 || status === 401 || status === 403) console.warn('push.rejected', status);
    // 401 and 403 are about the server's own key. Deleting phones over them would lose everyone to one wrong setting.
    if (status !== 401 && status !== 403) await this.noted(subs.failed(sub.id));
    return { status, retryAt: null, tried: true };
  }

  private async retry({ id, memberId }: RetryRow): Promise<void> {
    const { store, subs } = this.host;
    const now = this.host.now();
    const due = store.dueRetries(memberId, now).find((r) => r.id === id);
    if (!due) return;
    if (due.tries >= PUSH_CONFIG.retry.maxTries || now >= due.expiresAt || this.host.isForeground(due.memberId)) {
      store.takeRetry(id);
      return;
    }
    const sub = await subs.byId(due.subId);
    const silentUntil = sub ? this.silentUntil(sub.endpoint) : null;
    if (silentUntil !== null) {
      store.postponeRetry(id, silentUntil); // not a try: nothing was sent
      return;
    }
    const r = store.takeRetry(id);
    if (!r || !sub || sub.member_id !== r.memberId) return;
    const item = this.stillWorth(r, sub.tz);
    if (!item) return;
    if (item.type === 'notice' && this.overLimit(item.notice)) {
      this.log(r.memberId, kindOf(item), 'inbox-only', 'hour-limit');
      return;
    }
    const { payload, opts } = await this.compose(item, r.memberId);
    const left = Math.max(1, Math.ceil((r.expiresAt - now) / 1000));
    const a = await this.deliver(sub, payload, { ...opts, ttl: Math.min(opts.ttl, left) });
    if (ok(a.status)) {
      for (const n of noticesOf(item)) store.dropHeld(n.id);
      if (!r.counted) this.count(r.memberId, item);
      store.countedPush(r.pushId);
    } else if (a.retryAt !== null) {
      const tries = r.tries + (a.tried ? 1 : 0);
      if (tries < PUSH_CONFIG.retry.maxTries) store.addRetry({ ...r, notBefore: a.retryAt, tries });
    }
    this.log(r.memberId, kindOf(item), 'push-now', 'retry', [a.status]);
  }

  /** What is left of a push that has to be tried again. Budgets were settled at the first try; the clock was not. */
  private stillWorth(r: RetryRow, tz: string): PushItem | null {
    const { about, memberId } = r;
    const now = this.host.now();
    const prefs = this.prefs(memberId);
    const calm: RecipientState = { present: false, pushAvailable: true, tz, prefs, sentToday: { touch: 0, turn: 0, system: 0 }, lastTurnPushAt: null };

    if (about.type === 'digest' || about.type === 'farewell') {
      const hushed = (at: number): boolean => this.logic.route({ cls: 'partner', kind: about.type }, { ...calm, prefs: { ...prefs, classes: { ...prefs.classes, partner: true } } }, at).how !== 'push-now';
      if (!prefs.classes.app || prefs.digestTime === null || (prefs.quietUntil ?? 0) > now) return null;
      if (hushed(now) && !hushed(r.at)) return null; // a time inside quiet hours is fine only when the member chose it
      if (about.type === 'farewell') return { type: 'farewell' };
      const bottle = bottleOf(this.notices(memberId), memberId, this.host.getDoc(COLL.state, memberId, memberId), now);
      return bottle.length > 0 ? { type: 'digest', bottle } : null;
    }

    const ready: PushNotice[] = [];
    for (const { id, at } of about.notices) {
      const n = this.notice(id, memberId);
      if (!PushDispatcher.open(n) || n.at !== at) continue; // settled, or sent again: the newer send has its own verdict
      const v = this.logic.route(n, calm, now);
      if (v.how === 'push-now') ready.push(n);
      // Waiting out a push service must not end in the middle of the night.
      else if (v.how === 'hold-until' && !r.counted) this.host.store.hold({ noticeId: id, memberId, releaseAt: v.at ?? now, reason: v.reason, heldAt: now });
    }
    const first = ready[0];
    if (!first) return null;
    return ready.length === 1 ? { type: 'notice', notice: first } : { type: 'bundle', why: about.why ?? 'turn', notices: ready };
  }
}
