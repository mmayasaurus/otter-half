// Background work (spec 4.9). Each job may run on both phones at once and at any time: claims and wallet keys make
// a second run harmless.
import { JANITOR, LANTERN, SPEND } from './config';
import { emit } from './bus';
import type { LateNews } from './bus';
import { levelForXp } from './curve';
import { dayDiff } from './clock';
import {
  claimLevel, halfOf, isAsking, isComplete, isPaying, isQuietPair, levelGrantId, payGrant, pairReceipt, paySettlement, rewards, settlePair,
} from './engine';
import { dayOfGrantId, dayOfTallyId } from './ids';
import { coastName, numbered, waypointAt } from './lanterns';
import { clock, postFeed, stats, today } from './ports';
import { announcePouch, giveBack, placeLantern, publicReason } from './spend';
import { STRINGS, t } from './strings';
import { getPref, setPref } from '@/core/prefs';
import {
  COLL, RAFT_DOC, deviceId, flushPurse, get, isOnline, list, markSeen, me, meOrNull, now, onSession, op, purse, purseBusy, raftCreatedAt, ready,
  seenId, sessionKey, subscribe, wait, write,
} from './store';
import { evaluateUnlocks, raftDayOf, unlockDef } from './unlocks';
import type { LedgerEntry } from './types';

const REPAIR_AFTER_MS = 10_000;

/** A line of the wallet service's ledger, as useLedger() from @/core/services returns it. */
export interface PurseLine {
  id: string;
  kind: 'grant' | 'spend';
  by: string;
  feature: string;
  reason: string;
  at: number;
  shells: number;
  pearls: number;
}

// ----- jobs --------------------------------------------------------------------------------------------------------

export async function claimStarter(): Promise<void> {
  if (!isOnline()) return;
  await rewards.grant({ key: 'milestone.starter', moduleId: 'meta-economy', sourceId: me().id, quiet: true });
}

export async function settleAll(): Promise<void> {
  if (!isOnline()) return;
  for (const doc of list(COLL.pairs)) {
    if (doc.data && !doc.data.settled && isComplete(doc.data) && !isAsking(doc.id)) {
      const result = await settlePair(doc.id);
      if (result.status === 'offline') return;
      if (result.status === 'settled' && !isQuietPair(doc.id)) emit('late', [{ receipt: result.receipt, pair: doc.data.key, backlog: false }]);
    }
  }
}

/** Pay every Bond level reached that has no payout yet, lowest first. */
export async function checkLevels(): Promise<void> {
  if (!isOnline()) return;
  for (let i = 0; i < 20 && purseBusy(); i++) await wait(250); // an unconfirmed payout may still be rolled back
  const level = levelForXp(purse().xp);
  const missing: number[] = [];
  for (let n = level; n >= 2; n--) if (!get(COLL.grants, levelGrantId(n))) missing.unshift(n);
  for (const n of missing) claimLevel(n);
  if (level > 1) stats().max('meta-economy.bond-level', level);
}

/** The highest level whose payout has reached the purse. */
export function paidLevel(docs = list(COLL.grants)): number {
  let top = 1;
  for (const doc of docs) {
    const level = doc.data?.level;
    if (typeof level === 'number' && doc.data.applied && level > top) top = level;
  }
  return top;
}

const LEVEL_PREF = 'meta-economy.level.';
/** Tell features about a confirmed level-up, once per device. */
function announceLevel(): void {
  const key = sessionKey();
  if (!key) return;
  const top = paidLevel();
  const last = getPref<number>(LEVEL_PREF + key, 1);
  if (top <= last) return;
  setPref(LEVEL_PREF + key, top);
  emit('level', { from: last, to: top });
}

export async function checkUnlocks(): Promise<void> {
  const latched = get(COLL.unlocks, RAFT_DOC);
  const open = evaluateUnlocks(levelForXp(purse().xp), raftDayOf(raftCreatedAt(), now()), latched);
  if (open.length === 0) return;
  await write([op.merge(COLL.unlocks, RAFT_DOC, Object.fromEntries(open.map(({ id, by }) => [`o_${id}`, { at: now(), by }])))]);
  for (const { id } of open) {
    const def = unlockDef(id)!;
    await postFeed({
      kind: 'unlock.opened', line: def.line, predicate: t('wake.unlock', { title: def.title }), weight: 2,
      link: def.link ?? '/purse', dedupeKey: `unlock:${id}`, icon: def.icon,
    }).catch(() => undefined);
  }
}

/** Finish what a closed app or a dropped connection left half done. */
export async function repair(): Promise<void> {
  if (!isOnline()) return;
  await flushPurse();
  const member = me().id;
  const old = (at: number): boolean => at < now() - REPAIR_AFTER_MS;
  for (const { id, data } of list(COLL.grants)) {
    if (data && !data.applied && !isPaying(id) && old(data.at) && (data.by === member || data.scope === RAFT_DOC)) await payGrant(id, data);
  }
  for (const { id, data } of list(COLL.pairs)) {
    if (data?.settled && !data.settled.applied && !isPaying(id) && old(data.settled.at)) await paySettlement(id, data, data.settled);
  }
  for (const { data: entry } of list(COLL.ledger)) {
    if (!entry) continue;
    if (entry.by === member && entry.undoneAt && !entry.refunded && old(entry.undoneAt)) await giveBack(entry, 'refunded');
    if (entry.giftTo === member && entry.pouch === 'opened' && !entry.applied && old(entry.at)) await giveBack(entry, 'applied');
    if (entry.by === member && entry.kind === 'lantern' && entry.state === 'done' && !entry.undoneAt && !get(COLL.lanterns, entry.id)) await placeLantern(entry);
  }
}

/** My purchases that never heard back from the wallet, and are old enough to judge. */
export function unanswered(at = now()): LedgerEntry[] {
  const member = meOrNull()?.id;
  return list(COLL.ledger)
    .map((doc) => doc.data)
    .filter((entry) => entry?.by === member && entry.state === 'pending' && at - entry.at > SPEND.pendingStaleMs);
}

/** Decide each unanswered purchase from the wallet service's own ledger: a matching line means the money did leave. */
export async function resolveUnanswered(lines: readonly PurseLine[]): Promise<void> {
  if (!isOnline()) return;
  const open = unanswered();
  if (open.length === 0) return;
  const matches = (entry: LedgerEntry, l: PurseLine): boolean =>
    l.kind === 'spend' && l.by === entry.by && l.feature === entry.moduleId && l.reason === publicReason(entry) &&
    (entry.currency === 'pearls' ? l.pearls : l.shells) === -entry.amount && l.at >= entry.at - 1000 && l.at <= entry.at + SPEND.matchMs;
  // Lines that already stand for a finished purchase cannot vouch for another one.
  const taken = new Set<string>();
  const settled = list(COLL.ledger).map((doc) => doc.data).filter((e) => e?.by === open[0]!.by && e.state === 'done');
  for (const entry of settled) {
    const line = lines.find((l) => !taken.has(l.id) && matches(entry, l));
    if (line) taken.add(line.id);
  }
  for (const entry of open.sort((a, b) => a.at - b.at)) {
    const line = lines.find((l) => !taken.has(l.id) && matches(entry, l));
    if (!line) {
      await write([op.merge(COLL.ledger, entry.id, { state: 'void' })]);
      continue;
    }
    taken.add(line.id);
    await write([op.merge(COLL.ledger, entry.id, { state: 'done' })]);
    if (entry.kind === 'lantern') await placeLantern(entry);
    if (entry.kind === 'pouch') await announcePouch(entry).catch(() => undefined);
    emit('spend', { entry: { ...entry, state: 'done' } });
  }
}

/** Purchases of mine whose undo window has closed and that the feed has not heard about. */
export async function postSettledSpends(): Promise<void> {
  const member = meOrNull()?.id;
  const at = now();
  const shore = numbered(list(COLL.lanterns).map((doc) => doc.data).filter(Boolean));
  for (const { data: entry } of list(COLL.ledger)) {
    if (!entry || entry.by !== member || entry.state !== 'done' || entry.undoneAt || entry.fed) continue;
    if (at <= entry.undoUntil && !entry.sealed) continue;
    if (entry.kind === 'lantern') {
      const lantern = shore.find((l) => l.id === entry.id);
      if (!lantern) continue;
      const place = waypointAt(lantern.position) ?? '';
      const coast = coastName(lantern.coast);
      const last = lantern.position === LANTERN.perCoast;
      await postFeed({
        kind: 'lantern.lit',
        line: last ? t('feed.lantern.done', { coast }) : place ? t('feed.lantern.ten', { place }) : t('feed.lantern'),
        predicate: last ? t('wake.lantern.done', { coast }) : place ? t('wake.lantern.ten', { place }) : t('wake.lantern'),
        weight: last ? 3 : place ? 2 : 1, link: '/purse?view=coast', dedupeKey: `lantern:${entry.id}`, icon: '🏮',
      });
    } else if (entry.currency === 'pearls') {
      const vars = { n: entry.amount, item: entry.label ?? STRINGS['ledger.item'] };
      await postFeed({
        kind: 'pearls.spent', line: t('feed.pearls', vars), predicate: t('wake.pearls', vars), weight: 1,
        link: '/purse?view=ledger', dedupeKey: `spend:${entry.id}`, icon: '🫧',
      });
    } else continue; // Shell purchases and pouches are nobody else's news
    await write([op.merge(COLL.ledger, entry.id, { fed: true })]);
  }
}

const JANITOR_PREF = 'meta-economy.janitorDay';
/** Clear away old day-to-day bookkeeping, once per device per day (spec 4.9 and acceptance item 20). */
export async function sweep(force = false): Promise<number> {
  const day = today();
  const key = `${sessionKey()}.${day}`;
  if (!force && getPref<string>(JANITOR_PREF, '') === key) return 0;
  setPref(JANITOR_PREF, key);
  const old = (label: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(label) && dayDiff(label, day) > JANITOR.keepDays;
  const ops = [
    ...list(COLL.grants).filter((doc) => doc.data?.applied && old(dayOfGrantId(doc.id))).map((doc) => op.del(COLL.grants, doc.id)),
    ...list(COLL.tally).filter((doc) => old(dayOfTallyId(doc.id))).map((doc) => op.del(COLL.tally, doc.id)),
    ...list(COLL.pairs)
      .filter((doc) => doc.data?.settled?.applied && doc.data.key !== 'pair.crate' && old(doc.data.settled.day))
      .map((doc) => op.del(COLL.pairs, doc.id)),
  ].slice(0, JANITOR.maxDeletes);
  for (let i = 0; i < ops.length; i += 100) await write(ops.slice(i, i + 100));
  return ops.length;
}

// ----- news from the other phone -------------------------------------------------------------------------------------

/** Pairs settled since I last looked: live ones as they arrive, older ones together when the app opens. */
async function announcePairs(openedAt: number): Promise<void> {
  const member = meOrNull();
  if (!member) return;
  const pointer = get(COLL.seen, seenId(member.id))?.pairAt;
  const fresh = list(COLL.pairs)
    .filter((doc) => doc.data?.settled && doc.data.settled.at > (pointer ?? openedAt) && halfOf(doc.data, member.id))
    .sort((a, b) => a.data.settled!.at - b.data.settled!.at);
  if (fresh.length === 0) {
    if (pointer === undefined) await markSeen({ pairAt: openedAt });
    return;
  }
  await markSeen({ pairAt: fresh[fresh.length - 1]!.data.settled!.at });
  const news: LateNews[] = [];
  for (const { id, data } of fresh) {
    if (data.settled!.device === deviceId()) continue; // this phone already said so when it settled it
    const receipt = pairReceipt(id, data.settled!);
    const live = data.settled!.at >= openedAt;
    emit('pair', { key: data.key, pairId: data.pairId, receipt, live });
    if (!isQuietPair(id)) news.push({ receipt, pair: data.key, backlog: !live });
  }
  if (news.length) emit('late', news);
}

// ----- running them ---------------------------------------------------------------------------------------------------

const JOBS = {
  starter: claimStarter, settle: settleAll, repair, levels: checkLevels, unlocks: checkUnlocks,
  feed: postSettledSpends,
  sweep: async (): Promise<void> => {
    await sweep();
  },
};
export type Job = keyof typeof JOBS;

const running = new Map<Job, Promise<void>>();
const again = new Set<Job>();

/** Run a job now; a request while it is running makes it run once more. Errors are logged, never thrown. */
export function run(job: Job): Promise<void> {
  const active = running.get(job);
  if (active) {
    again.add(job);
    return active;
  }
  const task = (async () => {
    do {
      again.delete(job);
      try {
        if (meOrNull()) await JOBS[job]();
      } catch (error) {
        console.warn(`[rewards] the ${job} job will try again later`, error);
      }
    } while (again.has(job));
  })().finally(() => running.delete(job));
  running.set(job, task);
  return task;
}

/** Everything that waits for a connection, in an order that lets each step use the one before. */
export async function catchUp(): Promise<void> {
  for (const job of ['starter', 'settle', 'repair', 'levels', 'unlocks', 'feed', 'sweep'] as const) await run(job);
}

let starts = 0;
let stopAll: (() => void) | null = null;

/** Start the workers (the host does this once). Returns the matching stop. */
export function startWorkers(): () => void {
  starts += 1;
  if (starts === 1) stopAll = begin();
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    starts -= 1;
    if (starts === 0) {
      stopAll?.();
      stopAll = null;
    }
  };
}

function begin(): () => void {
  let alive = true;
  let who: string | null = null;
  let feedTimer: ReturnType<typeof setTimeout> | undefined;
  let unlocksKnown = new Set<string>();

  const latchedIds = (): string[] => Object.keys(get(COLL.unlocks, RAFT_DOC) ?? {}).map((key) => key.slice(2));
  const onUnlocks = (): void => {
    for (const id of latchedIds()) {
      if (unlocksKnown.has(id)) continue;
      unlocksKnown.add(id);
      const latch = get(COLL.unlocks, RAFT_DOC)?.[`o_${id}`];
      emit('unlock', { id, by: latch?.by === 'level' ? 'level' : 'day' });
    }
  };
  const armFeed = (): void => {
    clearTimeout(feedTimer);
    const at = now();
    const member = meOrNull()?.id;
    const next = list(COLL.ledger)
      .map((doc) => doc.data)
      .filter((e) => e && e.by === member && e.state === 'done' && !e.fed && !e.undoneAt && (e.currency === 'pearls' || e.kind === 'lantern'))
      .map((e) => Math.max(0, e.undoUntil - at));
    if (next.length) feedTimer = setTimeout(() => void run('feed').then(() => { if (alive) armFeed(); }), Math.min(...next) + 1500);
  };

  let openedAt = now();
  const openFor = async (): Promise<void> => {
    const key = sessionKey();
    if (!key || key === who) return;
    who = key;
    await ready();
    if (!alive || who !== sessionKey()) return;
    openedAt = now();
    unlocksKnown = new Set(latchedIds());
    await announcePairs(openedAt);
    announceLevel();
    await catchUp();
    if (alive) armFeed();
  };

  const resume = (): void => {
    if (!who || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
    void catchUp();
  };
  const stops = [
    onSession(() => void openFor()),
    subscribe(COLL.pairs, () => {
      if (!who) return;
      void announcePairs(openedAt);
      if (list(COLL.pairs).some((doc) => doc.data && !doc.data.settled && isComplete(doc.data))) void run('settle');
    }),
    subscribe(COLL.grants, () => who && announceLevel()),
    subscribe(COLL.unlocks, () => who && onUnlocks()),
    subscribe(COLL.ledger, () => who && armFeed()),
    clock().onRollover(() => {
      void run('unlocks');
      void run('sweep');
    }),
  ];
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', resume);
    stops.push(() => document.removeEventListener('visibilitychange', resume));
  }
  void openFor();
  return () => {
    alive = false;
    clearTimeout(feedTimer);
    stops.forEach((stop) => stop());
  };
}

