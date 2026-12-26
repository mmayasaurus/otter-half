// The shared well's documents without any React: which voyage is current, what a draft is worth, the once-only effects of
// a pass, and the words for it. `departure.ts` sends turns; `useVoyage.ts` is the hook.

import { link } from '@/core/nav';
import { activity, notify, stats } from '@/core/services';
import { recordOutcome, rewardMoment, submitCoopRecord } from '@/kits/arcade-kit';
import { COPY } from './content';
import {
  IllegalPlacement, playCoop, turnComplete, type CoopAction, type CoopOutcome, type CoopState, type DraftDoc, type WellDoc,
} from './coop';
import { GAME_ID, STAGE_COUNT } from './rules';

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

export function effectsOf(before: Pick<WellDoc, 'stage'>, after: CoopState, outcomes: readonly CoopOutcome[]): PassEffects {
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

export const quiet = (what: string) => (error: unknown): void => console.warn(`Tidestack: ${what} did not go through`, error);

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
export async function afterPass(wellId: string, after: CoopState, fx: PassEffects, myName: string): Promise<void> {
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

/** A draft as stored. `leaving`: the turn was passed without a connection and sails as soon as there is one. */
export interface StoredDraft extends DraftDoc { leaving?: boolean }

export const draftIdOf = (memberId: string): string => `draft.${memberId}`;

/** Newest first. */
export function newestVoyages<T extends { id: string }>(docs: readonly T[], count: number): T[] {
  return docs.filter((d) => voyageNumber(d.id) > 0).sort((a, b) => voyageNumber(b.id) - voyageNumber(a.id)).slice(0, count);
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
