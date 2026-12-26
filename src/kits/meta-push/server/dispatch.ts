// The notice pipeline inside the Raft's Durable Object (spec 4.8, 4.10 to 4.13): settle, decide, ring, hold, release
// as one bundle, the daily bottle, retries. It never calls the alarm API itself; it asks its host for a time.
import { PUSH_CONFIG } from './config';
import { NEW_DIGEST, decide, decideDigest, weekOf } from './decide';
import type { Verdict } from './decide';
import type { BuiltPush } from './payload';
import { COLL, badgeCount, bottleOf, num, prefsOver, rec, toNotice } from './notice';
import { buildPush, firstFit, fitPayload, nextTrim, topicFor } from './payload';
import type { MemberRow, PushCount, PushStore, SubStore } from './store';
import type { NotifyLogic, NotifyPrefs, PushItem, PushNotice, PushPayload, PushSubRow, RecipientState, SendOpts, SendResult } from './types';

/** Everything the pipeline needs from the world. RaftRoom implements it; the tests fake it. */
export interface PushHost {
  spaceId: string;
  now(): number;
  members(): { id: string; name: string }[];
  /** A document's data, private documents included. Null when missing or deleted. */
  getDoc(coll: string, id: string): unknown;
  listDocs(coll: string): { id: string; data: unknown }[];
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

const NO_COUNT: PushCount = { touch: 0, turn: 0, system: 0 };
const SYSTEM_COUNT: PushCount = { touch: 0, turn: 0, system: 1 };

const kindOf = (item: PushItem): string =>
  item.type === 'notice' ? item.notice.kind : item.type === 'bundle' ? `bundle.${item.why}` : item.type;

function countOf(item: PushItem): PushCount {
  if (item.type === 'digest' || item.type === 'farewell') return SYSTEM_COUNT;
  const notices = item.type === 'notice' ? [item.notice] : item.notices;
  const turn = notices.some((n) => n.cls === 'turn') ? 1 : 0;
  return { touch: notices.some((n) => n.cls === 'partner' && n.kind.startsWith('touch.')) ? 1 : 0, turn, system: turn };
}

const ok = (status: number): boolean => status === 200 || status === 201 || status === 202;

export class PushDispatcher {
  private running: Promise<void> | null = null;

  constructor(private readonly host: PushHost, private readonly logic: NotifyLogic) {}

  // ---- hooks -----------------------------------------------------------------------------------------------

  /** After every committed write. `doc` is the document's data, or null when it was deleted. */
  onDocChange(coll: string, id: string, doc: unknown): void {
    if (coll === COLL.inbox || coll === COLL.extras) this.intake(id, coll === COLL.inbox && doc === null);
    else if (coll === COLL.prefs) this.planDigest(id);
  }

  onForeground(memberId: string, on: boolean): void {
    if (!on) return;
    const m = this.host.store.member(memberId);
    this.host.store.dropHeldOf(memberId); // they are looking at the tray now
    this.host.store.saveMember({
      ...m,
      lastFgAt: this.host.now(),
      digest: m.digest ? { ...m.digest, unopenedRun: 0, farewellSent: false } : null,
    });
  }

  /** A phone registered, changed zone or left: the next daily slot depends on it. */
  async onSubscriptionsChanged(memberId: string): Promise<void> {
    const newest = (await this.host.subs.of(this.host.spaceId, memberId))[0];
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
    // Sending yields to other events; a second alarm must not walk the same rows meanwhile.
    this.running ??= this.sweep().finally(() => {
      this.running = null;
      const next = this.nextAlarmAt();
      if (next !== null) this.host.requestAlarm(next);
    });
    return this.running;
  }

  // ---- intake ----------------------------------------------------------------------------------------------

  private notice(id: string): PushNotice | null {
    return toNotice(id, this.host.getDoc(COLL.inbox, id), this.host.getDoc(COLL.extras, id));
  }

  /** Gone, settled or already opened: nothing left to ring about. */
  private static open(n: PushNotice | null): n is PushNotice {
    return n !== null && n.resolvedAt === undefined && n.readAt === undefined;
  }

  private intake(id: string, deleted: boolean): void {
    const { store } = this.host;
    const n = deleted ? null : this.notice(id);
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
    store.addPending(id, n.to, now + PUSH_CONFIG.settleMs);
    this.host.requestAlarm(now + PUSH_CONFIG.settleMs);
  }

  // ---- the alarm -------------------------------------------------------------------------------------------

  private async sweep(): Promise<void> {
    const { store } = this.host;
    const now = this.host.now();
    // One bad row must never stop the others; it is already off its queue when it is worked on.
    const each = async <T>(rows: readonly T[], work: (row: T) => Promise<void>): Promise<void> => {
      for (const row of rows) {
        try {
          await work(row);
        } catch (err) {
          console.warn('push.sweep', err instanceof Error ? err.message : err);
        }
      }
    };
    await each(store.dueRetries(now), (r) => this.retry(r));
    await each(store.duePending(now), (p) => this.settle(p.noticeId, p.memberId, p.stage));
    await each(store.dueHeldMembers(now), (m) => this.release(m));
    await each(store.dueDigests(now), (m) => this.digest(m));
    store.forgetSeenBefore(now - PUSH_CONFIG.maxIntakeAgeMs);
  }

  private async usableSubs(memberId: string): Promise<{ usable: PushSubRow[]; tz: string }> {
    const now = this.host.now();
    const all = await this.host.subs.of(this.host.spaceId, memberId);
    const usable = this.host.send ? all.filter((s) => s.backoff_until === null || s.backoff_until <= now) : [];
    return { usable, tz: all[0]?.tz ?? this.host.store.member(memberId).tz ?? 'UTC' };
  }

  private prefs(memberId: string): NotifyPrefs {
    return prefsOver(this.logic.defaultPrefs, this.host.getDoc(COLL.prefs, memberId));
  }

  /** Counters belong to the recipient's day; a new day starts them at zero. */
  private memberToday(memberId: string, tz: string): MemberRow {
    const m = this.host.store.member(memberId);
    const day = this.logic.dayKeyAt(this.host.now(), tz);
    return m.day === day ? { ...m, tz } : { ...m, tz, day, touch: 0, turn: 0, system: 0 };
  }

  private stateOf(memberId: string, subs: { usable: PushSubRow[]; tz: string }): RecipientState {
    const m = this.memberToday(memberId, subs.tz);
    return {
      present: this.host.isForeground(memberId),
      pushAvailable: subs.usable.length > 0,
      tz: subs.tz,
      prefs: this.prefs(memberId),
      sentToday: { touch: m.touch, turn: m.turn, system: m.system },
      lastTurnPushAt: m.lastTurnPushAt,
    };
  }

  private acked(n: PushNotice): boolean {
    const got = rec(rec(this.host.getDoc(COLL.acks, n.to))?.got);
    return got?.[n.id] === n.at;
  }

  private log(memberId: string, kind: string, how: string, reason: string, statuses: number[] | null = null): void {
    this.host.store.log({ at: this.host.now(), memberId, kind, how, reason, statuses: statuses?.length ? statuses.join(',') : null });
  }

  private async settle(id: string, memberId: string, stage: 0 | 1): Promise<void> {
    const { store } = this.host;
    const subs = await this.usableSubs(memberId);
    const n = this.notice(id);
    if (!PushDispatcher.open(n)) {
      store.dropPending(id);
      return;
    }
    const now = this.host.now();
    const state = this.stateOf(memberId, subs);
    let v: Verdict = decide(this.logic, n, state, now);
    if (v.how === 'toast' && !this.acked(n)) {
      if (stage === 0) {
        store.waitForAck(id, now + PUSH_CONFIG.ackWaitMs);
        return;
      }
      v = decide(this.logic, n, { ...state, present: false }, now); // the socket looks alive, the phone is not
    }
    if (!store.dropPending(id)) return;
    if (v.how !== 'hold-until') store.dropHeld(id); // an earlier send may still be held: this verdict covers it
    if (v.how === 'hold-until') {
      store.hold({ noticeId: id, memberId, releaseAt: v.at ?? now, reason: v.reason, heldAt: now });
      this.log(memberId, n.kind, v.how, v.reason);
    } else if (v.how === 'push-now') {
      await this.ring({ type: 'notice', notice: n }, memberId, subs.usable, v.reason);
    } else {
      this.log(memberId, n.kind, v.how, v.reason);
    }
  }

  private async release(memberId: string): Promise<void> {
    const { store } = this.host;
    const subs = await this.usableSubs(memberId);
    const now = this.host.now();
    if (this.host.isForeground(memberId)) {
      store.dropHeldOf(memberId);
      return;
    }
    const state = { ...this.stateOf(memberId, subs), present: false };
    const batch: PushNotice[] = [];
    const reasons = new Set<string>();
    for (const row of store.dueHeld(memberId, now)) {
      const n = this.notice(row.noticeId);
      // Sent again a moment ago: the pending row decides about the new words.
      if (!PushDispatcher.open(n) || now - row.heldAt > PUSH_CONFIG.maxHoldMs || store.isPending(row.noticeId)) {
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
    if (batch.length === 1) return this.ring({ type: 'notice', notice: first }, memberId, subs.usable, 'ok');
    const why = reasons.has('quiet-hours') ? 'morning' : reasons.has('quiet-tide') ? 'quiet' : 'turn';
    return this.ring({ type: 'bundle', why, notices: batch }, memberId, subs.usable, 'ok');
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
    const subs = await this.usableSubs(memberId);
    const now = this.host.now();
    const m = this.memberToday(memberId, subs.tz);
    store.saveMember(m);
    this.planDigest(memberId); // first, so nothing below can leave the slot due for ever
    const today = this.logic.dayKeyAt(now, subs.tz);
    const stateDoc = this.host.getDoc(COLL.state, memberId);
    const appDay = rec(stateDoc)?.lastForegroundDay;
    const fgDays = [m.lastFgAt === null ? null : this.logic.dayKeyAt(m.lastFgAt, subs.tz), typeof appDay === 'string' ? appDay : null];
    const lastForegroundDay = fgDays.filter((d): d is string => d !== null).sort().pop() ?? null;
    const bottle = bottleOf(this.notices(), memberId, stateDoc, now);
    const plan = decideDigest(this.logic, { ...(m.digest ?? NEW_DIGEST), lastForegroundDay }, {
      pushAvailable: subs.usable.length > 0,
      present: this.host.isForeground(memberId),
      awayUntilMs: num(rec(this.host.getDoc(COLL.away, memberId))?.untilMs) ?? null,
      tuckedIn: rec(rec(this.host.getDoc(COLL.days, today))?.tucked)?.[memberId] === true,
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
    await this.ring(plan.send === 'bottle' ? { type: 'digest', bottle } : { type: 'farewell' }, memberId, subs.usable, plan.gate);
  }

  // ---- sending ---------------------------------------------------------------------------------------------

  private notices(): PushNotice[] {
    const extras = new Map(this.host.listDocs(COLL.extras).map((d) => [d.id, d.data]));
    return this.host.listDocs(COLL.inbox).flatMap((d) => toNotice(d.id, d.data, extras.get(d.id)) ?? []);
  }

  private words(item: PushItem, memberId: string): BuiltPush {
    return buildPush(item, {
      origin: this.host.origin,
      badge: badgeCount(this.notices(), memberId),
      discreet: this.prefs(memberId).discreet,
      partnerName: this.host.members().find((m) => m.id !== memberId)?.name ?? '',
      sealedLine: this.logic.sealedLine,
    });
  }

  private async ring(item: PushItem, memberId: string, subs: readonly PushSubRow[], reason: string): Promise<void> {
    const now = this.host.now();
    const built = this.words(item, memberId);
    // What is waiting to be tried again about the same bottles is older than this push.
    for (const n of item.type === 'notice' ? [item.notice] : item.type === 'bundle' ? item.notices : []) this.host.store.dropRetriesOf(n.id);
    const opts: SendOpts = { ttl: built.ttl, topic: await topicFor(memberId, built.tag), urgency: built.urgency };
    const pushId = this.host.newId();
    const count = countOf(item);
    const kind = kindOf(item);

    const answers = await Promise.all(subs.map(async (sub) => ({ sub, ...(await this.deliver(sub, built.payload, opts)) })));
    const rang = answers.some((a) => ok(a.status));
    if (rang) this.count(memberId, count);
    for (const a of answers) {
      if (a.retryAt === null) continue;
      this.host.store.addRetry({
        id: `${pushId}.${a.sub.id}`, pushId, subId: a.sub.id, memberId, noticeId: item.type === 'notice' ? item.notice.id : null,
        kind, payload: built.payload, opts, count: rang ? null : count, notBefore: a.retryAt, tries: 1, expiresAt: now + built.ttl * 1000,
      });
    }
    this.log(memberId, kind, 'push-now', reason, answers.map((a) => a.status));
  }

  private count(memberId: string, c: PushCount): void {
    if (c === NO_COUNT || c.touch + c.turn + c.system === 0) return;
    const stored = this.host.store.member(memberId);
    const m = this.memberToday(memberId, stored.tz ?? 'UTC');
    this.host.store.saveMember({
      ...m, touch: m.touch + c.touch, turn: m.turn + c.turn, system: m.system + c.system,
      lastTurnPushAt: c.turn ? this.host.now() : m.lastTurnPushAt,
    });
  }

  /** One push to one phone, with the status table of 4.13. `retryAt` is set when it is worth one more try. */
  private async deliver(sub: PushSubRow, payload: PushPayload, opts: SendOpts): Promise<{ status: number; retryAt: number | null }> {
    const { subs, send } = this.host;
    if (!send) return { status: 0, retryAt: null };
    let step = firstFit(payload);
    let res = await send(sub, fitPayload(payload, step), opts);
    for (let i = 0; res.status === 413 && i < PUSH_CONFIG.payload.maxTrimRetries; i++) {
      const next = nextTrim(payload, step);
      if (next === null) break;
      step = next;
      res = await send(sub, fitPayload(payload, step), opts);
    }
    const now = this.host.now();
    const { status } = res;
    const { retry } = PUSH_CONFIG;
    if (ok(status)) {
      await subs.sent(sub.id, now);
      return { status, retryAt: null };
    }
    if (status === 404 || status === 410) {
      await subs.drop(sub.id); // the phone registers again on its next health check if it still wants to
      return { status, retryAt: null };
    }
    if (status === 429) {
      const wait = Math.min(Math.max(res.retryAfterMs ?? retry.defaultBackoffMs, retry.minBackoffMs), retry.maxBackoffMs);
      await subs.backOff(sub.id, now + wait);
      return { status, retryAt: now + wait };
    }
    await subs.failed(sub.id);
    if (status === 0 || status >= 500) return { status, retryAt: now + retry.serverErrorMs };
    if (status === 400 || status === 401 || status === 403) console.warn('push.rejected', status);
    return { status, retryAt: null };
  }

  private async retry(r: ReturnType<PushStore['dueRetries']>[number]): Promise<void> {
    const { store, subs } = this.host;
    store.dropRetry(r.id);
    const now = this.host.now();
    if (r.tries >= PUSH_CONFIG.retry.maxTries || now >= r.expiresAt || this.host.isForeground(r.memberId)) return;
    const n = r.noticeId === null ? null : this.notice(r.noticeId);
    if (r.noticeId !== null && (!PushDispatcher.open(n) || store.isPending(r.noticeId))) return;
    const sub = await subs.byId(r.subId);
    if (!sub || sub.member_id !== r.memberId) return;

    // Waiting out a push service must not end in the middle of the night. Budgets were settled at the first try.
    if (r.kind !== 'digest') {
      const calm = { present: false, pushAvailable: true, tz: sub.tz, prefs: this.prefs(r.memberId), sentToday: NO_COUNT, lastTurnPushAt: null };
      const v = this.logic.route({ cls: n?.cls ?? 'partner', kind: n?.kind ?? r.kind }, calm, now);
      if (v.how === 'hold-until' && n && r.count) store.hold({ noticeId: n.id, memberId: r.memberId, releaseAt: v.at ?? now, reason: v.reason, heldAt: now });
      if (v.how !== 'push-now') return;
    }
    // The words as they are now: the bottle may have been sent again, or the member turned discreet.
    const payload = n ? this.words({ type: 'notice', notice: n }, r.memberId).payload : r.payload;
    const a = await this.deliver(sub, payload, { ...r.opts, ttl: Math.max(1, Math.ceil((r.expiresAt - now) / 1000)) });
    if (ok(a.status) && n) store.dropHeld(n.id);
    if (ok(a.status) && r.count) {
      this.count(r.memberId, r.count);
      store.countedPush(r.pushId);
    } else if (a.retryAt !== null && r.tries + 1 < PUSH_CONFIG.retry.maxTries) {
      store.addRetry({ ...r, notBefore: a.retryAt, tries: r.tries + 1 });
    }
    this.log(r.memberId, r.kind, 'push-now', 'retry', [a.status]);
  }
}
