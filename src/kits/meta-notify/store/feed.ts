// The Wake model: joins core.activity (the store of record) with this kit's documents, posts and reacts.
import { activityColl, COLL } from '../config';
import {
  applyShare, buildMoment, countDay, fitsCaps, hydrateMoment, isAdopted, isFeedSilent, mergeMoment, predicateOf,
  readActivityItem, readMoment,
} from '../logic/feed';
import type { ActivityItem, MomentContext, MomentNames } from '../logic/feed';
import { adoptedMomentId, fnv1a, mergedMomentKey, momentIdFor, plainMomentKey, sourceKey } from '../logic/ids';
import { addMonths, monthsBetween, utcMonth } from '../logic/time';
import { FeedInputError, validatePost } from '../logic/validate';
import type { Platform } from '../platform';
import { t } from '../strings';
import type {
  AdoptedMomentDoc, FeedItem, FeedPost, MemberId, MomentExtraDoc, NoticeInput, ReactionId, ShareLevel, ShareResolver,
  WakeMonthDoc, WakeTotalsDoc,
} from '../types';

/** The counters of earlier builds, still part of the sum. */
const OLD_TOTALS_ID = 'raft';

export interface FeedDeps {
  raftDay(ms: number): string;
  sendNotice(n: NoticeInput): Promise<string>;
  strict(): boolean;
}

interface Joined { moments: Map<string, MomentExtraDoc>; adopted: Map<string, AdoptedMomentDoc> }

export class FeedStore {
  private chain: Promise<unknown> = Promise.resolve();
  private reactions: Promise<unknown> = Promise.resolve();
  private resolver: ShareResolver | null = null;
  private joinedFrom: unknown = null;
  private joined: Joined = { moments: new Map(), adopted: new Map() };

  constructor(private readonly p: Platform, private readonly deps: FeedDeps) {}

  setShareResolver(fn: ShareResolver): void {
    this.resolver = fn;
  }

  // ---- reading ------------------------------------------------------------------------------------------------

  private names(): MomentNames {
    const people = [this.p.me(), this.p.partner()];
    return {
      nameOf: (id) => people.find((m) => m?.id === id)?.name || null,
      we: t('wake.we'),
      someone: t('wake.someone'),
    };
  }

  private join(): Joined {
    const docs = this.p.list(COLL.moments);
    if (docs === this.joinedFrom) return this.joined;
    const out: Joined = { moments: new Map(), adopted: new Map() };
    for (const doc of docs) {
      const m = readMoment(doc.data);
      if (!m) continue;
      if (isAdopted(m)) out.adopted.set(m.itemId, m);
      else out.moments.set(m.key, m);
    }
    this.joinedFrom = docs;
    this.joined = out;
    return out;
  }

  /** The oldest month worth looking at: the Raft's first. */
  firstMonth(): string {
    const created = this.p.raftCreatedAt();
    return utcMonth(created > 0 ? created : this.p.now());
  }

  /** Every moment filed under these months that this phone has loaded, newest first. */
  itemsIn(months: readonly string[]): FeedItem[] {
    const { moments, adopted } = this.join();
    const names = this.names();
    const seen = new Set<string>();
    const out: FeedItem[] = [];
    for (const month of months) {
      for (const doc of this.p.list(activityColl(month))) {
        const item = readActivityItem(doc);
        // The same key in two months is one moment posted by both phones around midnight.
        if (!item || seen.has(item.key ?? item.id)) continue;
        seen.add(item.key ?? item.id);
        out.push(hydrateMoment(item, item.key === null ? undefined : moments.get(item.key), adopted.get(item.id), names));
      }
    }
    return out.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
  }

  async range(fromMs: number, toMs: number): Promise<FeedItem[]> {
    if (!(toMs > fromMs)) return [];
    const months = monthsBetween(fromMs, toMs);
    await Promise.all([...months.map(activityColl), COLL.moments].map((coll) => this.p.load(coll)));
    return this.itemsIn(months).filter((i) => i.at >= fromMs && i.at < toMs);
  }

  totals(): { moments: number; reactions: number } {
    const old = this.p.get<WakeTotalsDoc>(COLL.totals, OLD_TOTALS_ID)?.data;
    const sum = { moments: old?.moments ?? 0, reactions: old?.reactions ?? 0 };
    for (const { id, data } of this.p.list<WakeMonthDoc | null>(COLL.totals)) {
      if (id === OLD_TOTALS_ID || data?.v !== 1) continue;
      sum.moments += Object.keys(data.moments ?? {}).length;
      sum.reactions += Object.keys(data.reactions ?? {}).length;
    }
    return sum;
  }

  /** Adds one thing to the totals, once and for good. False when it was there already. */
  private async count(what: 'moments' | 'reactions', month: string, thing: string): Promise<boolean> {
    await this.p.load(COLL.totals);
    const key = fnv1a(thing);
    if (this.p.get<WakeMonthDoc>(COLL.totals, month)?.data?.[what]?.[key] === 1) return false;
    await this.p.merge(COLL.totals, month, { v: 1, [what]: { [key]: 1 } });
    return true;
  }

  // ---- posting ------------------------------------------------------------------------------------------------

  private async levelOf(topic: string, owner: MemberId): Promise<ShareLevel> {
    this.resolver ??= await this.p.findShareResolver();
    return this.resolver ? this.resolver(topic, owner) : 'private';
  }

  post(p: FeedPost): Promise<void> {
    const run = this.chain.then(() => this.postNow(p));
    this.chain = run.catch(() => undefined); // the caller gets the error; the next post is not held up by it
    return run;
  }

  private async postNow(given: FeedPost): Promise<void> {
    if (isFeedSilent(given)) return;
    const me = this.p.me();
    if (!me) throw new FeedInputError('feed.post: nobody is signed in');
    const level = given.share ? await this.levelOf(given.share.topic, given.share.owner ?? me.id) : 'full';
    const p = applyShare(given, level);
    if (!p) return;
    try {
      validatePost(p, [me.name, this.p.partner()?.name ?? ''].filter((n) => n !== ''), this.p.raftName());
    } catch (error) {
      if (this.deps.strict()) throw error;
      console.warn((error as Error).message);
      return;
    }

    const now = this.p.now();
    const month = utcMonth(now);
    const recent = [month, addMonths(month, -1)];
    await Promise.all([...recent.map(activityColl), COLL.moments].map((coll) => this.p.load(coll)));

    const bucket = this.deps.raftDay(now);
    const fresh = this.p.newId();
    const key = p.dedupeKey === undefined ? plainMomentKey(fresh) : mergedMomentKey(bucket, p.dedupeKey);
    const ctx: MomentContext = { me: me.id, now, bucket, key, id: momentIdFor(key), source: sourceKey(p.sourceId ?? fresh) };
    const cached = this.join().moments.get(key);
    const weight = p.weight ?? 1;
    if (!cached) {
      const { moments } = this.join();
      const keyOf = new Map<string, string>();
      for (const m of recent) {
        for (const doc of this.p.list(activityColl(m))) {
          const item = readActivityItem(doc);
          if (item?.key) keyOf.set(item.id, item.key);
        }
      }
      const day = countDay(
        this.itemsIn(recent),
        (item) => moments.get(keyOf.get(item.id) ?? '')?.bucket ?? this.deps.raftDay(item.at),
        bucket,
      );
      if (!fitsCaps(weight, p.moduleId, day)) return;
      const doc = buildMoment(p, ctx);
      // A merge, not a set: the other phone may be posting the same moment right now.
      await this.p.merge(COLL.moments, doc.id, doc);
    } else {
      const { patch, overflow } = mergeMoment(cached, p, ctx);
      await this.p.merge(COLL.moments, cached.id, patch);
      if (overflow) await this.p.inc(COLL.moments, cached.id, 'extra', 1);
    }
    const said = predicateOf(p, me, this.p.partner()?.name ?? null);
    await this.p.postActivity({
      feature: p.moduleId, text: said.text, together: said.together, key,
      icon: p.icon, link: p.link ?? '/wake',
    });
    if (Math.max(weight, cached?.weight ?? 1) > 1) await this.count('moments', (cached?.bucket ?? bucket).slice(0, 7), key);
  }

  // ---- reactions ------------------------------------------------------------------------------------------------

  private locate(id: string): ActivityItem | null {
    // Moments older than the loaded months are not on any screen, so walking them is never needed.
    for (const month of monthsBetween(this.p.raftCreatedAt() || this.p.now(), this.p.now())) {
      const doc = this.p.get(activityColl(month), id);
      const item = doc ? readActivityItem(doc) : null;
      if (item) return item;
    }
    return null;
  }

  /** One after the other, so that quick taps end where the last one pointed. */
  react(id: string, r: ReactionId | null): Promise<void> {
    const run = this.reactions.then(() => this.reactNow(id, r));
    this.reactions = run.catch(() => undefined);
    return run;
  }

  private async reactNow(id: string, r: ReactionId | null): Promise<void> {
    const me = this.p.me();
    const item = this.locate(id);
    if (!me || !item) return;
    await this.p.load(COLL.moments);
    const moment = item.key === null ? undefined : this.join().moments.get(item.key);
    const adopted = this.join().adopted.get(item.id);
    const had = (moment ?? adopted)?.reactions?.[me.id] !== undefined;
    if (!had && r === null) return;
    if (moment) {
      await this.p.merge(COLL.moments, moment.id, { reactions: { [me.id]: r } });
    } else {
      const docId = adoptedMomentId(item.id);
      await this.p.merge(COLL.moments, docId, { v: 1, id: docId, adopted: true, itemId: item.id, reactions: { [me.id]: r } });
    }
    if (had || r === null) return;
    // On, off and on again is still one reaction: it counts once and the partner hears of it once.
    const month = moment ? moment.bucket.slice(0, 7) : utcMonth(item.at);
    const first = await this.count('reactions', month, `${item.key ?? item.id}|${me.id}`);
    if (!first || !this.p.partner()) return;
    await this.deps.sendNotice({
      to: 'partner', cls: 'partner', kind: 'wake.react', moduleId: 'meta-notify', tag: 'wake.react',
      title: t('wake.react', { me: me.name }),
      // {n} stays open: the notice fills it with its own count.
      titleMany: t('wake.react.many', { me: me.name, n: '{n}' }),
      link: `/wake?at=${encodeURIComponent(id)}`, icon: '🌊',
    });
  }

  // ---- housekeeping -----------------------------------------------------------------------------------------------

  moments(): MomentExtraDoc[] {
    return [...this.join().moments.values()];
  }

  /** Remove a settled moment: the activity item first, then what this kit knows about it. */
  async remove(m: MomentExtraDoc): Promise<void> {
    // Near midnight at a month's end the item may be filed one month later than the kit's own clock reading.
    const months = [...new Set([utcMonth(m.at), utcMonth(m.at + 60_000)])];
    for (const month of months) {
      await this.p.load(activityColl(month));
      for (const doc of this.p.list(activityColl(month))) {
        const item = readActivityItem(doc);
        if (item?.key === m.key) await this.p.removeActivity(item);
      }
    }
    await this.p.del(COLL.moments, m.id);
  }
}
