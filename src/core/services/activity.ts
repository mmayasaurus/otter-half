// The shared activity feed: notable moments either partner (or both) can look back on.
//
// Documents: core.activity.<YYYY-MM>/<id> → ActivityData. One collection per month (UTC) keeps every load
// small; the hook reads the newest months first and only reaches further back when it needs more items.
//   id = safeId(key) for a post with an idempotency key (both phones posting the same moment make one item)
//   id = newId()     otherwise
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { db, newId, now, useSession } from '@/core/sdk';
import type { Doc, Json } from '@/core/sdk';
import { activityShard, cleanPredicate, describeActivity, mergeActivity, monthsBack } from './activity.logic';
import type { ActivityData, ActivityItem, ActivityLine } from './activity.logic';
import { useToday } from './clock';
import { addMonths, utcMonth } from './day';
import { safeId } from './ids';
import { clip } from './inbox.logic';
import { loadQuietly } from './load';
import * as who from './who';

export interface ActivityPost {
  feature: string;
  /** A predicate in the past tense without a subject: "won Four in a Row", "finished the crossword". */
  text: string;
  /** One emoji. Default: the feature's icon (resolved by whoever renders the feed). */
  icon?: string;
  /** In-app path, e.g. link('table-chess', '/m/abc'). Default: the feature's root. */
  link?: string;
  /** True for something the two did together — shown as "You two …". */
  together?: boolean;
  /** Idempotency key: the same key is posted once, whichever phone gets there first. */
  key?: string;
}

/** A feed item with its sentence already worded for the person looking at it. */
export interface ActivityEntry extends ActivityItem {
  line: ActivityLine;
}

/** What useActivity returns: the entries themselves (an array, newest first) plus paging state. */
export type ActivityFeed = ActivityEntry[] & {
  /** The same entries as a plain array, for `const { items } = useActivity()`. */
  items: ActivityEntry[];
  loading: boolean;
  /** True when there are older entries, or older months that have not been looked at yet. */
  hasMore: boolean;
  /** Show up to `limit` more, reaching into older months as needed. */
  loadMore(): void;
};

/** Months loaded up front, and how far back the hook reaches by itself to fill one page. */
const INITIAL_MONTHS = 2;
const AUTO_MONTHS = 12;

function toItem(doc: Doc<ActivityData>): ActivityItem | null {
  const d = doc.data as Partial<ActivityData> | null;
  if (!d || typeof d !== 'object' || typeof d.text !== 'string') return null;
  return {
    id: doc.id,
    by: typeof d.by === 'string' ? d.by : doc.createdBy,
    feature: typeof d.feature === 'string' ? d.feature : '',
    text: d.text,
    icon: typeof d.icon === 'string' ? d.icon : null,
    link: typeof d.link === 'string' ? d.link : null,
    together: d.together === true,
    at: typeof d.at === 'number' ? d.at : doc.createdAt,
    key: typeof d.key === 'string' ? d.key : null,
  };
}

function describe(item: Pick<ActivityData, 'by' | 'text' | 'together'>): ActivityLine {
  return describeActivity(item, who.meOrNull()?.id ?? '', who.nameOf);
}

const posting = new Set<string>();

async function post(opts: ActivityPost): Promise<string | null> {
  const member = who.me();
  const text = clip(cleanPredicate(opts?.text ?? ''), 160);
  if (!opts || typeof opts.feature !== 'string' || !opts.feature || !text) {
    throw new Error('activity.post needs a feature id and a text');
  }
  const key = typeof opts.key === 'string' && opts.key.trim() ? opts.key.trim() : null;
  const at = now();
  const month = utcMonth(at);
  const data: ActivityData = {
    by: member.id,
    feature: opts.feature,
    text,
    icon: clip(opts.icon, 16),
    link: clip(opts.link, 300) ?? `/f/${opts.feature}`,
    together: opts.together === true,
    at,
    key,
  };
  if (!key) {
    const id = newId();
    await db.set(activityShard(month), id, data as unknown as Json);
    return id;
  }
  // Keyed: one fixed id, so two phones posting the same moment write the same document. Skip when it is already
  // there (this month or last) so a repeat call cannot bump an old moment back to the top.
  const id = safeId(key);
  if (posting.has(id)) return null;
  posting.add(id);
  try {
    const shards = [activityShard(month), activityShard(addMonths(month, -1))];
    await Promise.all(shards.map(loadQuietly));
    if (shards.some((coll) => db.get(coll, id))) return null;
    await db.set(shards[0], id, data as unknown as Json);
    return id;
  } finally {
    posting.delete(id);
  }
}

export const activity = {
  /**
   * Post a moment to the couple's feed. Resolves with the item id, or null when that `key` was already posted.
   * Works offline (delivered later).
   */
  post,
  /** Word an item for the signed-in viewer: "You won …", "Sam won …", "You two won …". */
  describe,
  /**
   * Remove an item (for undo): by the `key` it was posted with (looks at this month and the last), or by the item
   * itself. Fine to call when it is already gone.
   */
  async remove(target: string | Pick<ActivityItem, 'id' | 'at'>): Promise<void> {
    if (typeof target !== 'string') {
      await db.del(activityShard(utcMonth(target.at)), target.id);
      return;
    }
    const id = safeId(target.trim());
    const month = utcMonth(now());
    const shards = [activityShard(month), activityShard(addMonths(month, -1))];
    await Promise.all(shards.map(loadQuietly));
    await Promise.all(shards.filter((coll) => db.get(coll, id)).map((coll) => db.del(coll, id)));
  },
};

// A live view over several month collections with a snapshot that keeps its identity until one of them changes.
function useShards(colls: string[]): Doc<ActivityData>[][] {
  const joined = colls.join('|');
  const store = useMemo(() => {
    const names = joined ? joined.split('|') : [];
    let last: Doc<ActivityData>[][] = [];
    return {
      subscribe(cb: () => void): () => void {
        const offs = names.map((name) => db.subscribe(name, cb));
        return () => offs.forEach((off) => off());
      },
      get(): Doc<ActivityData>[][] {
        const next = names.map((name) => db.list<ActivityData>(name));
        if (next.length === last.length && next.every((list, i) => list === last[i])) return last;
        last = next;
        return last;
      },
    };
  }, [joined]);
  useEffect(() => {
    for (const name of joined ? joined.split('|') : []) void loadQuietly(name);
  }, [joined]);
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

function useLoadingAny(colls: string[]): boolean {
  const joined = colls.join('|');
  const store = useMemo(() => {
    const names = joined ? joined.split('|') : [];
    return {
      subscribe(cb: () => void): () => void {
        const offs = names.map((name) => db.subscribe(name, cb));
        return () => offs.forEach((off) => off());
      },
      get: (): boolean => names.some((name) => db.isLoading(name)),
    };
  }, [joined]);
  return useSyncExternalStore(store.subscribe, store.get, () => true);
}

/**
 * The couple's feed, newest first, already worded for the viewer (`entry.line.text`).
 * Returns an array that also carries `items`, `loading`, `hasMore` and `loadMore()`. It starts with `limit`
 * entries; every loadMore() shows up to `limit` more.
 */
export function useActivity(limit = 30): ActivityFeed {
  const session = useSession();
  useToday(); // re-render on a new day, so a new month is picked up
  const month = utcMonth(now());
  const created = session.space ? utcMonth(session.space.createdAt) : month;
  const earliest = created < month ? created : month;
  const [pages, setPages] = useState(1);
  const [depth, setDepth] = useState(INITIAL_MONTHS);
  const shown = Math.max(0, limit) * pages;

  const months = useMemo(() => monthsBack(month, depth, earliest), [month, depth, earliest]);
  const colls = useMemo(() => months.map(activityShard), [months]);
  const lists = useShards(colls);
  const loading = useLoadingAny(colls);
  const olderMonths = months[months.length - 1] > earliest;

  const meId = session.me?.id ?? '';
  const partnerName = session.partner?.name ?? null;
  const partnerId = session.partner?.id ?? null;

  const merged = useMemo(() => {
    const items = lists.map((docs) => docs.map(toItem).filter((item): item is ActivityItem => item !== null));
    return mergeActivity(items, Number.POSITIVE_INFINITY);
  }, [lists]);
  const entries = useMemo(() => {
    const nameOf = (id: string): string | null => (id === partnerId ? partnerName : who.nameOf(id));
    return merged.slice(0, shown).map((item) => ({ ...item, line: describeActivity(item, meId, nameOf) }));
  }, [merged, shown, meId, partnerId, partnerName]);

  // Quiet recent months: reach further back by itself until the page is full or a year has been covered.
  const missing = merged.length < shown;
  useEffect(() => {
    if (!loading && olderMonths && missing && depth < AUTO_MONTHS * pages) setDepth((d) => d + 1);
  }, [loading, olderMonths, missing, depth, pages]);

  const hasMore = merged.length > shown || olderMonths;
  const loadMore = useCallback(() => setPages((p) => p + 1), []);

  return useMemo(() => {
    const feed = [...entries] as ActivityFeed;
    feed.items = entries;
    feed.loading = loading;
    feed.hasMore = hasMore;
    feed.loadMore = loadMore;
    return feed;
  }, [entries, loading, hasMore, loadMore]);
}
