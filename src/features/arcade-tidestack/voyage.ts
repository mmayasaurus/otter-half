// The shared well's documents: which voyage is current, my draft, the pass, and the once-only effects of a pass.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, useCollection, useConnection, useDoc, type Doc } from '@/core/sdk';
import { activity, notify, stats } from '@/core/services';
import { newSeed, recordOutcome, rewardMoment, submitCoopRecord } from '@/kits/arcade-kit';
import { COPY } from './content';
import {
  DRAFTS, IllegalPlacement, WELLS, firstDoc, passDoc, playCoop, readWell, turnComplete,
  type CoopAction, type CoopOutcome, type CoopState, type DraftDoc, type WellDoc,
} from './coop';
import { GAME_ID, RULES_VERSION, STAGE_COUNT } from './rules';

export const TURN_KEY = `${GAME_ID}:well-turn`;
const HALFWAY = 5;

/** voyage-12 → 12; anything else → 0. */
export function voyageNumber(id: string): number {
  const n = Number(/^voyage-(\d+)$/.exec(id)?.[1]);
  return Number.isSafeInteger(n) ? n : 0;
}

/** The draft's actions when they still belong to this well at this revision, otherwise null. */
export function draftFor(draft: DraftDoc | undefined, wellId: string, rev: number, start: CoopState): readonly CoopAction[] | null {
  if (!draft || draft.wellId !== wellId || draft.baseRev !== rev || !Array.isArray(draft.actions)) return null;
  try {
    playCoop(start, draft.actions);
    return draft.actions;
  } catch (error) {
    if (error instanceof IllegalPlacement) return null;
    throw error;
  }
}

export interface PassEffects {
  /** Stages finished in this turn, by number. */
  stages: number[];
  arrived: boolean;
  /** Lantern Reef was reached in this turn. */
  halfway: boolean;
  rows: number;
}

export function effectsOf(before: WellDoc, after: CoopState, outcomes: readonly CoopOutcome[]): PassEffects {
  return {
    stages: outcomes.filter((o) => o.stageDone > 0).map((o) => o.stageDone),
    arrived: after.status === 'arrived',
    halfway: before.stage < HALFWAY && after.stage >= HALFWAY,
    rows: outcomes.reduce((n, o) => n + o.cleared.length, 0),
  };
}

/**
 * Every stage the last turn finished, as the document tells it: both phones claim their own reward from this, so it
 * must not depend on who is looking or how often.
 */
export function stagesOfLast(doc: Pick<WellDoc, 'status' | 'stage' | 'last'>): number[] {
  if (!doc.last) return [];
  const upTo = doc.status === 'arrived' ? STAGE_COUNT : doc.stage - 1;
  const out: number[] = [];
  for (let s = Math.max(1, doc.last.stageBefore); s <= upTo; s++) out.push(s);
  return out;
}

const quiet = (what: string) => (error: unknown): void => console.warn(`Tidestack: ${what} did not go through`, error);

/** Claims already made by this tab; the keys in the ledger are what really makes a claim count once. */
const claimed = new Set<string>();

/** Pays this phone's share of the stages the last turn finished. Safe to call whenever a voyage is on screen. */
export async function claimStages(wellId: string, doc: WellDoc): Promise<void> {
  for (const stage of stagesOfLast(doc)) {
    const key = `${wellId}:stage${stage}`;
    if (claimed.has(key)) continue;
    claimed.add(key);
    try {
      await rewardMoment('coop.win', { gameId: GAME_ID, key });
      await recordOutcome({ gameId: GAME_ID, kind: 'coop', key });
    } catch (error) {
      claimed.delete(key);
      quiet('a stage reward')(error);
    }
  }
}

/** Records, news and the partner's notice. Called only by the phone whose pass went through, right after it did. */
async function afterPass(wellId: string, after: CoopState, fx: PassEffects, myName: string): Promise<void> {
  const well = link(GAME_ID, '/well');
  const jobs: Array<Promise<unknown>> = [submitCoopRecord(GAME_ID, 'well-stage', after.stage, 'higher')];
  if (fx.halfway) {
    jobs.push(activity.post({ feature: GAME_ID, text: COPY.feed.stage5, together: true, key: `${GAME_ID}:${wellId}:stage5`, link: well }));
  }
  if (fx.arrived) {
    jobs.push(
      notify.clear(TURN_KEY),
      rewardMoment('coop.milestone', { gameId: GAME_ID, key: `${wellId}:arrived` }),
      submitCoopRecord(GAME_ID, 'voyage-pieces', after.placed, 'lower'),
      submitCoopRecord(GAME_ID, 'voyage-bails', after.bails, 'lower'),
      stats.record(GAME_ID, { result: 'done', mode: 'well', key: `${GAME_ID}:${wellId}:arrived` }),
      activity.post({ feature: GAME_ID, text: COPY.feed.arrived, icon: '🪵', together: true, key: `${GAME_ID}:${wellId}:arrived`, link: well }),
      notify.partner({
        feature: GAME_ID, kind: 'info', key: `${GAME_ID}:arrived:${wellId}`, title: COPY.notify.arrivedTitle, body: COPY.notify.arrivedBody, link: well,
      }),
    );
  } else {
    // Clearing takes the notice off both phones, so it has to be over before the new one is sent.
    jobs.push(notify.clear(TURN_KEY).then(() => notify.partner({
      feature: GAME_ID, kind: 'turn', key: TURN_KEY, title: COPY.notify.turnTitle, body: COPY.notify.turnBody(myName, fx.rows), link: well,
    })));
  }
  for (const result of await Promise.allSettled(jobs)) {
    if (result.status === 'rejected') quiet('something after the pass')(result.reason);
  }
}

export type PassOutcome = { kind: 'passed'; effects: PassEffects } | { kind: 'conflict' } | { kind: 'offline' } | { kind: 'busy' };

export interface Voyage {
  loading: boolean;
  doc: Doc<WellDoc> | undefined;
  /** Null when the document is from other rules or cannot be read. */
  state: CoopState | null;
  /** My saved actions for this very turn. */
  draft: readonly CoopAction[];
  /** The turn was passed while offline and waits for a connection. */
  leaving: boolean;
  setSail(): Promise<void>;
  save(actions: readonly CoopAction[], leaving?: boolean): void;
  pass(actions: readonly CoopAction[]): Promise<PassOutcome>;
}

interface StoredDraft extends DraftDoc { leaving?: boolean }

/** Newest first. */
export function newestVoyages<T extends { id: string }>(docs: readonly T[], count: number): T[] {
  return docs.filter((d) => voyageNumber(d.id) > 0).sort((a, b) => voyageNumber(b.id) - voyageNumber(a.id)).slice(0, count);
}

export function useVoyage(me: { id: string; name: string }, partnerId: string): Voyage {
  const { docs, loading } = useCollection<WellDoc>(WELLS);
  const recent = useMemo(() => newestVoyages(docs, 2), [docs]);
  const doc = recent.length > 0 ? recent[0] : undefined;
  useEffect(() => {
    // A pass that is still on its way may yet be refused; only a confirmed one is worth Shells.
    for (const d of recent) if (!d.pending && d.data.rulesVersion === RULES_VERSION) void claimStages(d.id, d.data);
  }, [recent]);
  const draftId = `draft.${me.id}`;
  const { data: stored, loading: draftLoading } = useDoc<StoredDraft>(DRAFTS, draftId);
  const state = useMemo(() => readWell(doc?.data), [doc?.data]);
  const mine = doc?.data.status === 'sailing' && doc.data.turn === me.id;

  const kept = useMemo(
    () => (doc && state && mine ? draftFor(stored, doc.id, doc.rev, state) : null), [doc, state, mine, stored],
  );
  // A draft for another turn has nothing to give back.
  const stale = !!stored && !!doc && !loading && !draftLoading && mine && state !== null && kept === null && !doc.pending;
  useEffect(() => {
    if (stale) void db.del(DRAFTS, draftId).catch(quiet('clearing an old draft'));
  }, [stale, draftId]);

  const setSail = useCallback(async () => {
    const n = voyageNumber(doc?.id ?? '') + 1;
    try {
      await db.set<WellDoc>(WELLS, `voyage-${n}`, firstDoc(newSeed(), me.id), { ifRev: 0 });
    } catch (error) {
      // The partner set sail at the same moment: theirs is the voyage, and it is already on its way here.
      if (!(error instanceof ConflictError)) throw error;
    }
  }, [doc?.id, me.id]);

  const save = useCallback((actions: readonly CoopAction[], leaving = false) => {
    if (!doc) return;
    const draft: StoredDraft = { wellId: doc.id, baseRev: doc.rev, actions: [...actions], ...(leaving ? { leaving: true } : {}) };
    void db.set<StoredDraft>(DRAFTS, draftId, draft, { private: true })
      .catch(quiet('saving the draft'));
  }, [doc, draftId]);

  const leaving = kept !== null && stored?.leaving === true;
  const { online } = useConnection();
  const busy = useRef(false);
  const pass = useCallback(async (actions: readonly CoopAction[]): Promise<PassOutcome> => {
    if (!doc || busy.current) return { kind: 'busy' };
    const wait = (): PassOutcome => {
      if (!leaving) save(actions, true);
      return { kind: 'offline' };
    };
    if (!online) return wait();
    busy.current = true;
    const dropDraft = (): Promise<unknown> => db.del(DRAFTS, draftId).catch(quiet('clearing the draft'));
    try {
      const { next, state: after, outcomes } = passDoc(doc.data, actions, me.id, partnerId);
      await db.set<WellDoc>(WELLS, doc.id, next, { ifRev: doc.rev });
      void dropDraft();
      const effects = effectsOf(doc.data, after, outcomes);
      void afterPass(doc.id, after, effects, me.name);
      return { kind: 'passed', effects };
    } catch (error) {
      if (error instanceof OfflineError) return wait();
      if (error instanceof ConflictError || error instanceof IllegalPlacement) {
        await dropDraft();
        return { kind: 'conflict' };
      }
      throw error;
    } finally {
      busy.current = false;
    }
  }, [doc, draftId, me.id, me.name, partnerId, save, leaving, online]);

  return {
    loading: loading || (mine && draftLoading), doc, state, draft: kept ?? NONE, leaving, setSail, save, pass,
  };
}
const NONE: readonly CoopAction[] = [];

/** Sends a turn that was passed offline, as soon as there is a connection. */
export function useDeparture(voyage: Voyage, onOutcome: (outcome: PassOutcome) => void): boolean {
  const { online } = useConnection();
  const [trying, setTrying] = useState(false);
  const { leaving, draft, pass, state } = voyage;
  const report = useRef(onOutcome);
  report.current = onOutcome;
  useEffect(() => {
    if (!online || !leaving || !state) return undefined;
    let live = true;
    const go = (): void => {
      setTrying(true);
      pass(draft).then((outcome) => live && report.current(outcome), quiet('sending the turn'))
        .finally(() => live && setTrying(false));
    };
    go();
    // A connection that was only just back may still drop the first try.
    const timer = setInterval(go, 8000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [online, leaving, draft, pass, state]);
  return trying;
}


/** What a pass deserves to be told about, if anything: Home Cove has a screen of its own. */
export function outcomeLine(outcome: PassOutcome, partner: string): string | undefined {
  if (outcome.kind === 'passed') return outcome.effects.arrived ? undefined : COPY.well.passed(partner);
  if (outcome.kind === 'conflict') return COPY.well.conflict;
  return outcome.kind === 'offline' ? COPY.well.offline : undefined;
}

/** The mode card's tag. */
export function wellBadge(doc: WellDoc | undefined, state: CoopState | null, draft: readonly CoopAction[], myId: string): string | undefined {
  if (!doc || !state || doc.status !== 'sailing') return undefined;
  if (doc.turn !== myId) return COPY.badge.stage(Math.min(STAGE_COUNT, doc.stage));
  if (draft.length > 0 && turnComplete(playCoop(state, draft).state, draft)) return COPY.badge.ready;
  return COPY.badge.myTurn;
}
