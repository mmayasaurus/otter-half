// Everything a round writes outside play-kit's own documents: drafts, set-aside marks, coral, keepsakes and the
// settling of a round. Each effect has its own once-only rule, and none depends on another having worked.
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, now } from '@/core/sdk';
import { PartyError, finishPlay, saveKeepsake } from '@/kits/party-play-kit';
import { cardArea } from './decks';
import { coralFromResult, coralId, discoveryKeepsakeId, growthOf, subjectOf } from './reef';
import type { CoralRow } from './reef';
import { feedFor, tierFor, totalsLine } from './rules';
import type { RoundOutcome, StepOutcome } from './rules';
import { COLL, MODULE_ID } from './types';
import type { KyAside, KyCard, KyCoral, KyDraft, KyEntry, KyMine, KyMode, KyRound, KySession, KySettled, KySummary } from './types';

export interface Pair {
  me: string;
  /** Both member ids in shared order. */
  members: [string, string];
  /** Their names, same order. */
  names: [string, string];
}
export interface StepSource {
  card: (step: number) => KyCard | undefined;
  entry: (member: string, step: number) => KyEntry | undefined;
}

/** For writes nobody waits for: an unexpected refusal reaches the console, a lost connection is no news. */
export function quietly(job: Promise<unknown>): void {
  job.catch((err: unknown) => {
    if (err instanceof OfflineError || (err instanceof PartyError && err.code === 'offline')) return;
    console.warn(`[${MODULE_ID}]`, err);
  });
}

// ---- Private notes --------------------------------------------------------------------------------------------

export const myId = (sid: string, me: string): string => `${sid}.${me}`;
type MinePatch = { [K in keyof Omit<KyMine, 'v' | 'drafts'>]?: KyMine[K] } & { drafts?: Record<string, [KyDraft] | null> };
export async function noteMine(sid: string, me: string, patch: MinePatch): Promise<void> {
  await db.merge(COLL.my, myId(sid, me), { v: 1, ...patch }, { private: true });
}
export const saveDraft = (sid: string, me: string, step: number, draft: KyDraft): Promise<void> =>
  noteMine(sid, me, { drafts: { [step]: [draft] } });
export const saveDrafts = (sid: string, me: string, drafts: ReadonlyMap<number, KyDraft>): Promise<void> =>
  noteMine(sid, me, { drafts: Object.fromEntries([...drafts].map(([step, d]) => [step, [d] as [KyDraft]])) });
export const clearDrafts = (sid: string, me: string, steps: readonly number[]): Promise<void> =>
  noteMine(sid, me, { drafts: Object.fromEntries(steps.map((s) => [s, null])) });

// ---- Setting a card aside --------------------------------------------------------------------------------------

export const asideId = (sid: string, step: number): string => `${sid}.${step}`;
export async function setAside(sid: string, step: number, cardId: string): Promise<void> {
  await db.set<KyAside>(COLL.aside, asideId(sid, step), { cardId });
}

// ---- Coral ------------------------------------------------------------------------------------------------------

function coralRows(): CoralRow[] {
  return db.list<KyCoral>(COLL.coral).flatMap((d) => (d.data ? [{ id: d.id, c: d.data }] : []));
}

/** Grows what these questions produced. Both phones write identical documents, so it needs no referee. */
export async function ensureCoral(session: KySession, pair: Pair, outcomes: readonly StepOutcome[], src: StepSource): Promise<void> {
  await db.load(COLL.coral);
  for (const o of outcomes) {
    const card = src.card(o.step);
    if (!card) continue;
    const at = Math.max(...pair.members.map((m) => src.entry(m, o.step)?.sealedAt ?? 0));
    const step = session.steps[o.step];
    for (const r of o.results) {
      const id = coralId(subjectOf(r), card.id);
      const doc = coralFromResult(r, {
        sessionId: session.id, cardId: card.id, cardRev: card.rev ?? 1, area: cardArea(card), question: card,
        members: pair.members, names: pair.names, at, authorId: step?.authorId,
      }, db.get<KyCoral>(COLL.coral, id)?.data);
      if (doc) await db.set<KyCoral>(COLL.coral, id, doc);
    }
  }
}

const clip = (s: string, max: number): string => {
  const points = Array.from(s);
  return points.length > max ? `${points.slice(0, max - 1).join('').trimEnd()}…` : s;
};

/** The learner keeps what they learned; for two tellings the first member does, and the preview gives nothing away. */
export async function keepDiscoveries(session: KySession, pair: Pair, outcomes: readonly StepOutcome[], src: StepSource): Promise<void> {
  await db.load(COLL.my);
  const [m0] = pair.members;
  for (const o of outcomes) {
    const card = src.card(o.step);
    if (!card) continue;
    for (const r of o.results) {
      const mine = r.family === 'me' ? r.kind === 'discovery' && r.guesser === pair.me : r.kind === 'tellings' && pair.me === m0;
      if (!mine) continue;
      const subject = subjectOf(r);
      const id = coralId(subject, card.id);
      if (db.get<KyMine>(COLL.my, myId(session.id, pair.me))?.data?.kept?.[id]) continue;
      const coral = db.get<KyCoral>(COLL.coral, id)?.data;
      if (!coral || coral.removed || coral.sessionId !== session.id) continue;
      const about = pair.names[pair.members.indexOf(subject)];
      const text = r.family === 'me' && coral.answer
        ? `${coral.answer.text}${coral.note ? ` · “${coral.note}”` : ''}` : 'Two answers to one question. Open the reef to see both.';
      await saveKeepsake({
        moduleId: MODULE_ID, kind: 'discovery', by: r.family === 'me' ? [r.subject, r.guesser] : [...pair.members],
        title: clip(r.family === 'me' ? `${about}: ${coral.q}` : `Two tellings: ${coral.q}`, 60),
        preview: { text: clip(text, 140), glyph: '🪸' }, link: link(MODULE_ID, `/reef/${coral.area}/${id}`),
      }, { id: discoveryKeepsakeId(coral, m0), announce: false });
      await noteMine(session.id, pair.me, { kept: { [id]: true } });
    }
  }
}

/** A marker rather than a delete, so the other phone does not grow the same piece again. */
export async function returnToSea(id: string): Promise<void> {
  await db.merge(COLL.coral, id, { removed: true, answer: null, note: null, guess: null, views: null, prev: null });
}

// ---- Settling ---------------------------------------------------------------------------------------------------

/** First come, first recorded. True when this phone writes the shared numbers of the round. */
async function claimRound(sid: string, me: string, round: KyRound): Promise<boolean> {
  try {
    await db.set<KyRound>(COLL.rounds, sid, round, { ifRev: 0 });
    return true;
  } catch (err) {
    if (!(err instanceof ConflictError)) throw err;
    return db.get<KyRound>(COLL.rounds, sid)?.data?.committedBy === me; // mine already: a retry after a cut connection
  }
}

const inFlight = new Map<string, Promise<KySettled | 'later'>>();

/** Pays me, and records the round once for both. 'later' = the connection went; call again when it is back. */
export function settle(session: KySession, pair: Pair, outcome: RoundOutcome, summaryLine: string): Promise<KySettled | 'later'> {
  const key = `${pair.me}|${session.id}`;
  const going = inFlight.get(key);
  if (going) return going;
  const job = settleOnce(session, pair, outcome, summaryLine).finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}

async function settleOnce(session: KySession, pair: Pair, outcome: RoundOutcome, summaryLine: string): Promise<KySettled | 'later'> {
  const { me } = pair;
  await Promise.all([db.load(COLL.my), db.load(COLL.rounds), db.load(COLL.coral)]);
  const known = db.get<KyMine>(COLL.my, myId(session.id, me))?.data?.settled;
  if (known) return known;
  const { totals, areas } = outcome;
  try {
    const claimer = await claimRound(session.id, me, {
      v: 1, mode: session.mode as KyMode, committedBy: me, committedAt: now(), questions: outcome.questions, totals, areas,
    });
    const first = db.list<KyRound>(COLL.rounds).every((d) => d.id === session.id);
    const feed = claimer ? feedFor({ first, ...growthOf(coralRows(), session.id) }) : null;
    const summary: KySummary = { ...totals, areas };
    const paid = await finishPlay(session, {
      tier: tierFor(outcome), outcome: { kind: 'shared' }, participants: outcome.participants.length ? outcome.participants : [me],
      mode: session.mode, summary, summaryLine: clip(summaryLine, 80),
      ...(claimer ? { stats: { rounds: 1, pieces: totals.pieces, discoveries: totals.discoveries, inSync: totals.inSync, twinTides: totals.twins } } : {}),
      feed: feed ? { text: feed, link: link(MODULE_ID, '/reef') } : null,
    });
    const settled: KySettled = { shells: paid.shells, pearls: paid.pearls, bondXp: paid.bondXp, capped: paid.capped };
    await noteMine(session.id, me, { settled });
    return settled;
  } catch (err) {
    if (err instanceof OfflineError || (err instanceof PartyError && err.code === 'offline')) return 'later';
    throw err;
  }
}

export const roundLine = (mode: KyMode, r: Pick<RoundOutcome, 'totals'>, matched: string): string =>
  (mode === 'about-us' ? matched : totalsLine(r.totals, ', '));
