// What happens around a move besides the move: bests, deep finds, the feed, rewards for solo games. Nothing here may
// ever stand between a player and the board, so nothing here rejects.
import { db, now, session } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { activity } from '@/core/services';
import { isKnownFind, recordFind } from '@/kits/word-kit';
import type { Dictionary } from '@/kits/word-kit';
import { raftDayKey, wordMoment } from '@/kits/word-duo-kit';
import { coopRating, finalScores, summarise } from '@/kits/word-tiles-kit';
import type { CoopRating, ScoredMove, TileState } from '@/kits/word-tiles-kit';
import { BIG_TURN, COLL, MODULE, RAFT_ROW, SOLO_LOG_ROWS } from '../config';
import { copy } from '../data/copy';
import { soloLogRow, soloOutcome } from '../game/solo';
import type { SoloDoc, SoloLogDoc } from '../game/solo';
import type { GameView } from '../game/view';
import { gameLink, resultKey } from './match';
import type { PartnerKind } from './match';

export interface RecordsDoc {
  bestTurn?: { word: string; score: number; at: number };
  longest?: { word: string; at: number };
  bestGame?: { score: number; at: number };
  fullHauls?: number;
  deepFinds?: number;
}
export interface RaftRecordsDoc {
  bestBuild?: { shared: number; par: number; rating: CoopRating; at: number };
}

async function quietly(what: string, run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (error) {
    console.warn(`${MODULE}: ${what} was not recorded`, error);
  }
}
const meId = (): string => session.get().me?.id ?? '';

async function myRecords(): Promise<RecordsDoc> {
  await db.load(COLL.records);
  return db.get<RecordsDoc>(COLL.records, meId())?.data ?? {};
}

/** After an accepted place move of mine. Resolves with whether it beat my best turn so far. */
export async function reportTurn(scored: ScoredMove): Promise<{ best: boolean }> {
  let best = false;
  await quietly('a turn', async () => {
    const mine = await myRecords();
    const at = now();
    const patch: RecordsDoc = {};
    const main = scored.words[0]!;
    if (scored.score > (mine.bestTurn?.score ?? 0)) {
      best = mine.bestTurn !== undefined;
      patch.bestTurn = { word: main.word, score: scored.score, at };
    }
    const longest = scored.words.reduce((a, b) => (b.word.length > a.word.length ? b : a)).word;
    if (longest.length > (mine.longest?.word.length ?? 0)) patch.longest = { word: longest, at };
    if (Object.keys(patch).length > 0) await db.merge(COLL.records, meId(), patch as Json);
    if (scored.fullRack) await db.inc(COLL.records, meId(), 'fullHauls', 1);
    if (patch.bestTurn) await wordMoment(MODULE, { type: 'best', key: 'turn', value: scored.score, higherIsBetter: true });
  });
  return { best };
}

/** Rare words of a play. Resolves with the ones nobody on this Raft had found before, longest first. */
export async function reportDeepFinds(scored: ScoredMove, core: Dictionary): Promise<string[]> {
  const words = [...new Set(scored.words.map((w) => w.word))].filter((w) => core.isDeepFind(w));
  const fresh: string[] = [];
  for (const word of words) {
    await quietly('a deep find', async () => {
      const isNew = !isKnownFind(word);
      // word-kit pays for it, counts it and tells the feed at its own milestones.
      const { first } = await recordFind(word, MODULE);
      if (!isNew || !first) return;
      fresh.push(word);
      await db.inc(COLL.records, meId(), 'deepFinds', 1);
    });
  }
  return fresh.sort((a, b) => b.length - a.length);
}

/** After my move in a partner game: the big-turn line, the shared day, and how the game ended if it did. */
export async function reportPartnerMove(o: {
  kind: PartnerKind;
  id: string;
  scored: ScoredMove;
  before: { moveAt: number | null; index: number };
  after: TileState;
  par: number | undefined;
  partnerName: string;
  markToday(): Promise<void>;
}): Promise<void> {
  const { kind, id, scored, after, partnerName } = o;
  const main = scored.words[0]?.word.toUpperCase();
  if (o.before.moveAt !== null && raftDayKey(o.before.moveAt) === raftDayKey()) await quietly('the shared day', o.markToday);
  if (after.phase === 'over') await quietly('the result', () => postResult(o));
  if (main && scored.score >= BIG_TURN) {
    await wordMoment(MODULE, {
      type: 'milestone', key: `big:${id}:${o.before.index}`, feedText: copy.feed.big(main, scored.score), link: gameLink(kind, id), icon: '🌊',
    });
  }

  function postResult({ after: state, par }: typeof o): Promise<unknown> {
    const final = finalScores(state);
    const top = summarise(state).bestPlay;
    const best = top ? copy.feed.best(top.word.toUpperCase(), top.score) : '';
    const [mine, theirs] = scored.seat === 0 ? final.scores : [final.scores[1], final.scores[0]];
    const { feed } = copy;
    const text = kind === 'coop' ? feed.built(final.shared ?? 0, partnerName, par, best)
      : final.winner === 'draw' ? feed.drew(mine, partnerName, best)
        : final.winner === scored.seat ? feed.won(mine, theirs, partnerName, best) : feed.lost(theirs, mine, partnerName, best);
    return activity.post({
      feature: MODULE, text, icon: '🪵', link: gameLink(kind, id), key: resultKey(kind, id),
      ...(kind === 'coop' || final.winner === 'draw' ? { together: true } : {}),
    });
  }
}

/** The first look at a finished game: bests of the whole game, and the draw we share. Safe to repeat. */
export async function reportFinished(view: GameView): Promise<void> {
  if (!view.finished || view.resignedBy !== null) return;
  const final = finalScores(view.state);
  const at = now();
  if (view.kind === 'coop') {
    const { par } = view.stored;
    const shared = final.shared ?? 0;
    if (par === undefined) return;
    await quietly('the best Build', async () => {
      await db.load(COLL.records);
      await db.update<RaftRecordsDoc>(COLL.records, RAFT_ROW, (cur) =>
        shared > (cur?.bestBuild?.shared ?? 0) ? { ...cur, bestBuild: { shared, par, rating: coopRating(shared, par), at } } : undefined,
      );
    });
    await wordMoment(MODULE, { type: 'best', key: 'build', value: shared, higherIsBetter: true });
    return;
  }
  const mine = final.scores[view.mySeat];
  await quietly('the best game', async () => {
    if (mine <= ((await myRecords()).bestGame?.score ?? 0)) return;
    await db.merge(COLL.records, meId(), { bestGame: { score: mine, at } });
    await wordMoment(MODULE, { type: 'best', key: 'game', value: mine, higherIsBetter: true });
  });
  if (view.kind === 'versus' && final.winner === 'draw') await wordMoment(MODULE, { type: 'together', ref: view.id, reason: 'draw' });
}

/** Settles a finished solo game once: the log row, the reward, the flag. Resolves with what was paid. */
export async function settleSolo(doc: SoloDoc): Promise<{ shells: number; pearls: number; xp: number } | null> {
  if (doc.status !== 'finished' || doc.reported) return null;
  let paid: { shells: number; pearls: number; xp: number } | null = null;
  await quietly('a solo game', async () => {
    const { outcome, scores } = soloOutcome(doc);
    await db.set<SoloLogDoc>(COLL.soloLog, doc.gameId, soloLogRow(doc), { private: true });
    paid = await wordMoment(MODULE, {
      type: 'finished', ref: doc.gameId, mode: 'solo', vsBot: true, outcome, score: scores[doc.humanSeat], at: doc.finishedAt ?? undefined,
    });
    // Another game may have taken the document meanwhile; then there is nothing left to flag.
    await db.load(COLL.solo);
    const current = db.get<SoloDoc>(COLL.solo, meId())?.data;
    if (current?.gameId === doc.gameId) await db.merge(COLL.solo, meId(), { reported: true });
    await trimSoloLog();
  });
  return paid;
}

async function trimSoloLog(): Promise<void> {
  await db.load(COLL.soloLog);
  const rows = [...db.list<SoloLogDoc>(COLL.soloLog)].sort((a, b) => b.data.finishedAt - a.data.finishedAt);
  for (const row of rows.slice(SOLO_LOG_ROWS)) await db.del(COLL.soloLog, row.id);
}
