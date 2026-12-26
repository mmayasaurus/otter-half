// The result pipeline (spec 4.18): one record per match, and each phone settles its own member's share once.
import { useEffect, useMemo } from 'react';
import { knownEntry } from './catalog';
import { feedLines, payoutFor, statsFor } from './results.logic';
import { getPort, useConnected, useMyId, usePortCollection } from './port';
import type { TablePort } from './port';
import type { MemberId, ModuleId, ResultRecord } from './types';

export const RESULTS = 'table-core-kit.results';
/** How long the other phones wait for the finishing phone to add feats before they settle without them. */
export const FEATS_WAIT_MS = 60_000;

export function isResult(x: unknown): x is ResultRecord {
  const r = x as Partial<ResultRecord> | null;
  return typeof r === 'object' && r !== null && typeof r.matchId === 'string' && typeof r.game === 'string' && Array.isArray(r.seats) && typeof r.outcome === 'object';
}

interface Settler {
  running: Promise<void> | null;
  again: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}
const settlers = new WeakMap<TablePort, Settler>();

/**
 * Pays out, counts and posts every result this phone's member has not settled yet, then marks it settled.
 * Safe to call at any time and from both phones: every grant, stat and post carries a key.
 */
export function settleResults(port: TablePort = getPort()): Promise<void> {
  let s = settlers.get(port);
  if (!s) settlers.set(port, (s = { running: null, again: false, timer: null }));
  const settler = s;
  if (settler.running) {
    settler.again = true;
    return settler.running;
  }
  settler.running = (async () => {
    do {
      settler.again = false;
      await settleOnce(port, settler);
    } while (settler.again);
  })()
    .catch((err: unknown) => console.error('[table] could not settle results', err))
    .finally(() => {
      settler.running = null;
    });
  return settler.running;
}

async function settleOnce(port: TablePort, settler: Settler): Promise<void> {
  const me = port.me()?.id;
  if (!me || !port.connected()) return; // what was paid already is only certain with the server's list
  await port.load(RESULTS);
  const nameOf = (id: string): string => port.members().find((m) => m.id === id)?.name ?? 'your partner';
  let wait = Infinity;
  for (const doc of port.list<ResultRecord>(RESULTS)) {
    const r = doc.data;
    if (!isResult(r) || r.settled?.[me] || !r.seats.includes(me)) continue;
    if (!knownEntry(r.game)) continue; // from a newer version of the app: this phone settles it after its update
    const age = port.now() - r.finishedAt;
    if (!r.featsDone && age < FEATS_WAIT_MS) {
      wait = Math.min(wait, FEATS_WAIT_MS - age);
      continue;
    }
    try {
      await settleOne(port, doc.id, r, me, nameOf);
    } catch (err) {
      console.error(`[table] could not settle ${doc.id}; the others go on`, err);
    }
  }
  if (wait !== Infinity) {
    if (settler.timer) clearTimeout(settler.timer);
    settler.timer = setTimeout(() => {
      settler.timer = null;
      void settleResults(port);
    }, wait + 500);
  }
}

async function settleOne(port: TablePort, id: string, r: ResultRecord, me: MemberId, nameOf: (id: string) => string): Promise<void> {
  for (const payout of payoutFor(r, me)) await port.grant(payout);
  for (const line of statsFor(r, me)) await port.recordStats(line);
  // the feed remembers keys for a while only; once the other phone has settled, its posts are already there
  if (!r.seats.some((who) => who !== me && r.settled?.[who])) {
    for (const line of feedLines(r, nameOf)) {
      await port.post({ feature: r.game, key: line.key, text: line.text, link: port.link(r.game, r.live ? '' : `?m=${r.matchId}`) });
    }
  }
  await port.merge(RESULTS, id, { settled: { [me]: port.now() } });
}

/** Settles whatever is open when a screen that shows results or matches is on. */
export function useSettling(): void {
  const port = getPort();
  const me = useMyId();
  const connected = useConnected();
  const { docs, loading } = usePortCollection<ResultRecord>(RESULTS);
  const open = me !== null && !loading && docs.some((d) => isResult(d.data) && !d.data.settled?.[me] && d.data.seats.includes(me));
  // featsDone and new records both change `docs`; a phone without a connection gets here again when it has one
  useEffect(() => {
    if (open && connected) void settleResults(port);
  }, [open, connected, docs, port]);
}

/** Finished matches, newest first. */
export function useResults(filter?: { game?: ModuleId; tag?: [string, string]; limit?: number }): ResultRecord[] {
  useSettling();
  const { docs } = usePortCollection<ResultRecord>(RESULTS);
  const game = filter?.game;
  const tag = filter?.tag?.[0];
  const value = filter?.tag?.[1];
  const limit = filter?.limit;
  return useMemo(() => {
    const out = docs
      .map((d) => d.data)
      .filter((r) => isResult(r) && (!game || r.game === game) && (!tag || r.tags?.[tag] === value))
      .sort((a, b) => b.finishedAt - a.finishedAt || (a.matchId < b.matchId ? 1 : -1));
    return limit === undefined ? out : out.slice(0, limit);
  }, [docs, game, tag, value, limit]);
}
