// Reaching an ending (spec 4.6). Every step can be repeated: on both phones at once, or on the next visit.
import { link } from '@/core/nav';
import { db, now } from '@/core/sdk';
import { finishPlay, saveKeepsake } from '@/kits/party-play-kit';
import { MODULE_ID, RUNS, SOLO } from '../config';
import { nodeOf } from '../logic/walk';
import { runOf } from '../logic/run';
import { endingKey, foundFirst } from '../logic/shelf';
import type { TaleSession } from '../logic/shelf';
import { feedLine, summaryLine } from '../strings';
import type { TaleCard } from '../content';
import type { Pair, Run, RunRecord, Seat, SoloRecord, SoloRun, Tale, TaleEnding, Walk } from '../types';

export function endingOf(tale: Tale, walk: Walk): TaleEnding | undefined {
  const last = walk.path[walk.path.length - 1];
  return walk.ending && last ? nodeOf(tale, last).ending : undefined;
}

const records = (): RunRecord[] => db.list<Run>(RUNS).map((d) => ({ ...d.data, id: d.id }));

export interface TogetherEnd {
  session: TaleSession;
  tale: Tale;
  card: TaleCard;
  walk: Walk;
  pairs: readonly (Pair | undefined)[];
  people: Record<Seat, string>;
  markWatched: () => Promise<void>;
}

export async function finishTogether({ session, tale, card, walk, pairs, people, markWatched }: TogetherEnd): Promise<void> {
  const ending = endingOf(tale, walk);
  if (!ending) return;
  await db.load(RUNS);
  if (!db.get(RUNS, session.id)) {
    const run = runOf(tale, walk, pairs, people, now());
    if (run) await db.set<Run>(RUNS, session.id, run);
  }
  const all = records();
  const run = all.find((r) => r.id === session.id);
  if (!run) return;
  const isNew = foundFirst(all, run);
  const key = endingKey(tale.id, ending.id);
  const at = link(MODULE_ID, `/ending/${key}`);
  if (isNew) {
    await saveKeepsake({
      moduleId: MODULE_ID, kind: 'ending', title: ending.title, by: [people.a, people.b],
      preview: { text: ending.line, glyph: ending.glyph }, link: at,
    }, { id: `tale.${key}`, announce: false });
  }
  await finishPlay(session, {
    tier: isNew ? 'long' : 'standard', outcome: { kind: 'shared' }, participants: [people.a, people.b], mode: 'read',
    summary: { taleId: tale.id, endingId: ending.id },
    stats: { tales: 1, endings: isNew ? 1 : 0, sync: walk.stops.filter((s) => s.how === 'sync').length },
    feed: isNew ? { text: feedLine(ending.title, card.title), link: at } : null,
    summaryLine: summaryLine(ending.title, card.title),
  });
  await markWatched();
}

export async function finishSolo(run: SoloRecord, tale: Tale, walk: Walk, me: string): Promise<void> {
  const ending = endingOf(tale, walk);
  if (!ending) return;
  await db.load(SOLO);
  if (db.get<SoloRun>(SOLO, run.id)?.data.endingId === undefined) {
    await db.merge(SOLO, run.id, { endingId: ending.id, at: now() }, { private: true });
  }
  const done = db.list<SoloRun>(SOLO).flatMap(({ id, data }) =>
    (data.taleId === tale.id && data.endingId === ending.id && data.at !== undefined ? [{ id, at: data.at }] : []));
  const first = done.sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1))[0]?.id === run.id;
  await finishPlay({ id: `solo.${run.id}`, moduleId: MODULE_ID, quiet: true }, {
    tier: first ? 'standard' : 'quick', outcome: { kind: 'shared' }, participants: [me], mode: 'solo', stats: { soloTales: 1 }, feed: null,
  });
}
