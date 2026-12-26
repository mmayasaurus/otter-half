// The end of a Solo run: one shared document, then whatever there is to celebrate.
import { db, now, type Member } from '@/core/sdk';
import { link } from '@/core/nav';
import { activity } from '@/core/services';
import { recordFind, type Dictionary } from '@/kits/word-kit';
import { ensurePuzzle, saveGhost, wordMoment, type SealedHandle } from '@/kits/word-duo-kit';
import { COLL, ID, LOCAL, RACK_SECONDS } from '../config';
import { buildEntry, buildGhost } from '../logic/round';
import { isBetterRun, toRunDoc, type SoloRack, type SoloRun } from '../logic/solo';
import type { FlotsamEntry, RackPayload, RecordsDoc, RoundDoc, RunDoc, SoloRunDoc } from '../logic/types';
import { rackKey, runIdOf } from '../logic/views';
import { dropLocal, saveSendable } from './local';
import { claimReport, extra, isReported, puzzleOpts, saveRecords, tellPartner } from './rounds';

const FEED_FROM = 5;

/** Everything here is a plain write, so it also works far out at sea; the rest is said when the shore is in reach. */
export async function closeRun(run: SoloRun, dict: Dictionary, meId: string): Promise<void> {
  const doc = toRunDoc(run, meId, now(), (w) => dict.isDeepFind(w));
  const old = db.get<RecordsDoc>(COLL.records, meId)?.data;
  if (!run.calm && isBetterRun(run, old?.bestSolo) && run.cleared > 0) doc.best = true;
  if (!run.calm) await saveSendable({ runId: run.runId, racks: run.done, sent: {} });
  await db.set<SoloRunDoc>(COLL.solo, run.runId, doc);
  if (doc.best) await db.merge<RecordsDoc>(COLL.records, meId, { bestSolo: { cleared: run.cleared, score: run.score, runId: run.runId, at: doc.at } });
  if (!run.calm) {
    const raw = Math.max(0, ...run.done.filter((r) => r.payload.seconds === RACK_SECONDS).map((r) => r.haul.raw));
    if (raw > (old?.bestRaw ?? 0)) await db.merge<RecordsDoc>(COLL.records, meId, { bestRaw: raw });
  }
  await dropLocal(LOCAL.solo);
}

/** Rewards, bests and feed lines of a finished run, once. Fails offline and is tried again when the summary is opened. */
export async function reportSolo(runId: string, doc: SoloRunDoc): Promise<void> {
  if (isReported(COLL.solo, runId)) return;
  await wordMoment(ID, { type: 'finished', ref: runId, mode: 'solo', ...(doc.calm ? {} : { score: doc.score }) });
  for (const word of doc.deep ?? []) await recordFind(word, ID);
  if (!doc.calm) {
    const raw = db.get<RecordsDoc>(COLL.records, doc.by)?.data?.bestRaw;
    if (raw) await wordMoment(ID, { type: 'best', key: 'raw', value: raw, higherIsBetter: true });
    if (doc.cleared > 0) await wordMoment(ID, { type: 'best', key: 'solo-racks', value: doc.cleared, higherIsBetter: true });
    const to = link(ID, `/solo/run/${runId}`);
    for (const index of doc.swept ?? []) {
      await activity.post({ feature: ID, text: 'swept a whole rack clean in Flotsam', icon: '🧹', link: to, key: `${ID}:sweep:${runId}.${index}` });
    }
    if (doc.best && doc.cleared >= FEED_FROM) {
      await activity.post({ feature: ID, text: `cleared ${doc.cleared} racks in a Flotsam solo run`, icon: '🪣', link: to, key: `${ID}:solo:${doc.by}:${doc.cleared}` });
    }
  }
  if (await claimReport(COLL.solo, runId)) {
    await extra('saving records', () => saveRecords(doc.by, { words: doc.longest ? [doc.longest] : [], count: doc.words, catches: doc.cleared }));
  }
}

export interface Sending {
  roundId: string;
  /** Written last: until then nobody sees any of it. */
  round: RoundDoc;
  rack: SoloRack;
  dict: Dictionary;
  me: Member;
  partner: Member;
}
/** A rack I have already played becomes an ordinary round with my half sealed and my ghost on the sand. */
export async function sendRack({ roundId, round, rack, dict, me, partner }: Sending, submit: SealedHandle<FlotsamEntry>['submit']): Promise<void> {
  const { payload, haul, startedAt, endedAt, early } = rack;
  await ensurePuzzle<RackPayload>(ID, rackKey(roundId), () => payload, puzzleOpts(dict));
  await submit(buildEntry(haul, { startedAt, endedAt, endedBy: early ? 'early' : 'clock', dictVersion: dict.version }));
  await extra('saving the ghost', () => saveGhost(ID, roundId, buildGhost(haul, me.id, endedAt - startedAt), { keep: true, notify: false }));
  const at = now();
  await db.set<RunDoc>(COLL.runs, runIdOf(roundId, me.id), {
    round: roundId, member: me.id, way: 'ghost', startedAt, endsAt: startedAt + payload.seconds * 1000, submittedAt: at, fromSolo: true,
  });
  await db.set<RoundDoc>(COLL.rounds, roundId, { ...round, played: { [me.id]: at } });
  await extra('the round notice', () => tellPartner({ roundId, round, me, partner }, false));
}
