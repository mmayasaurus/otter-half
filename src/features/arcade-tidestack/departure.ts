// Sending a turn of the shared well. A pass is a compare-and-set, so it needs the server: without a connection the turn
// stays in my draft, marked `leaving`, and the watch below sends it as soon as there is one. The watch belongs to the
// app, not to a screen, so the turn also sails while somebody is reading a list or feeding an otter.

import { ConflictError, OfflineError, connection, db, session, type Doc } from '@/core/sdk';
import { toast } from '@/core/ui';
import { COPY } from './content';
import { DRAFTS, IllegalPlacement, WELLS, passDoc, readWell, type CoopAction, type WellDoc } from './coop';
import {
  afterPass, draftFor, draftIdOf, effectsOf, newestVoyages, quiet, stagesOfLast,
  type PassEffects, type PassOutcome, type StoredDraft,
} from './voyage';

export interface TurnToPass {
  doc: Doc<WellDoc>;
  actions: readonly CoopAction[];
  me: { id: string; name: string };
  partnerId: string;
  /** It already waits in my draft. */
  saved?: boolean;
}

/** A connection that was only just back may still drop the first try. */
const RETRY_MS = 8000;

const dropDraft = (memberId: string): Promise<unknown> => db.del(DRAFTS, draftIdOf(memberId)).catch(quiet('clearing the draft'));

/** Keeps the turn on this phone until it can go. Resolves once the watch is on. */
async function keepForLater({ doc, actions, me, saved }: TurnToPass): Promise<void> {
  if (saved) return;
  const draft: StoredDraft = { wellId: doc.id, baseRev: doc.rev, actions: [...actions], leaving: true };
  await db.set<StoredDraft>(DRAFTS, draftIdOf(me.id), draft, { private: true }).catch(quiet('saving the turn'));
  watchDeparture();
}

const same = (a: CoopAction, b: CoopAction | undefined): boolean =>
  a.t === 'pocket' ? b?.t === 'pocket' : b?.t === 'place' && a.kind === b.kind && a.rot === b.rot && a.x === b.x && a.y === b.y;

/**
 * What these actions did when the well already holds them as its last turn. That happens when the server took the pass
 * but its answer got lost on the way: it was a pass like any other, and the partner has not been told yet.
 */
export function alreadyThere(doc: Doc<WellDoc> | undefined, actions: readonly CoopAction[], myId: string): PassEffects | null {
  if (!doc) return null;
  const { last } = doc.data;
  const state = readWell(doc.data);
  if (!last || !state || last.by !== myId || last.actions.length !== actions.length) return null;
  if (!actions.every((a, i) => same(a, last.actions[i]))) return null;
  return { ...effectsOf({ stage: last.stageBefore }, state, []), stages: stagesOfLast(doc.data), rows: last.rows };
}

function confirm(doc: Doc<WellDoc>, effects: PassEffects, me: TurnToPass['me']): PassOutcome {
  void dropDraft(me.id);
  const state = readWell(doc.data);
  if (state) void afterPass(doc.id, state, effects, me.name);
  return { kind: 'passed', effects };
}

// One send at a time for the whole app: the Pass button and the watch may both want the same turn.
let sending = false;

export async function passTurn(turn: TurnToPass): Promise<PassOutcome> {
  const { doc, actions, me, partnerId } = turn;
  if (sending) return { kind: 'busy' };
  sending = true;
  try {
    if (!connection.get().online) {
      await keepForLater(turn);
      return { kind: 'offline' };
    }
    const { next, state, outcomes } = passDoc(doc.data, actions, me.id, partnerId);
    const written = await db.set<WellDoc>(WELLS, doc.id, next, { ifRev: doc.rev });
    return confirm({ ...written, data: next }, effectsOf(doc.data, state, outcomes), me);
  } catch (error) {
    if (error instanceof OfflineError) {
      await keepForLater(turn);
      return { kind: 'offline' };
    }
    if (error instanceof ConflictError || error instanceof IllegalPlacement) {
      // The refusal brought the current version along.
      const now = db.get<WellDoc>(WELLS, doc.id);
      const effects = alreadyThere(now, actions, me.id);
      if (now && effects) return confirm(now, effects, me);
      await dropDraft(me.id);
      return { kind: 'conflict' };
    }
    throw error;
  } finally {
    sending = false;
  }
}

/** Sends the turn that waits in my draft. Null when none does (any more). */
export async function sendSaved(): Promise<PassOutcome | null> {
  await Promise.all([db.load(WELLS), db.load(DRAFTS)]);
  const { me, partner } = session.get();
  if (!me || !partner) return null;
  const draft = db.get<StoredDraft>(DRAFTS, draftIdOf(me.id))?.data;
  if (!draft?.leaving) return null;
  const doc = newestVoyages(db.list<WellDoc>(WELLS), 1)[0];
  if (!doc) return { kind: 'offline' };
  const state = readWell(doc.data);
  if (!state) return null; // another tide table: the well's own screen says what to do
  if (doc.id === draft.wellId) {
    const effects = alreadyThere(doc, draft.actions, me.id);
    if (effects) return confirm(doc, effects, me);
  }
  const mine = doc.data.status === 'sailing' && doc.data.turn === me.id;
  const actions = mine ? draftFor(draft, doc.id, doc.rev, state) : null;
  if (!actions) {
    await dropDraft(me.id);
    return { kind: 'conflict' };
  }
  return passTurn({ doc, actions, me, partnerId: partner.id, saved: true });
}

let stop: (() => void) | null = null;

/** Tries now, whenever the connection comes back and every few seconds, until the saved turn has gone. Safe to call often. */
export function watchDeparture(): void {
  if (stop) return;
  let trying = false;
  const attempt = async (): Promise<void> => {
    if (trying || !connection.get().online) return;
    trying = true;
    try {
      const outcome = await sendSaved();
      if (outcome?.kind === 'offline' || outcome?.kind === 'busy') return;
      stop?.();
      if (outcome) toast(sailedLine(outcome, session.get().partner?.name ?? ''));
    } catch (error) {
      quiet('sending the saved turn')(error);
    } finally {
      trying = false;
    }
  };
  const go = (): void => void attempt();
  const off = connection.subscribe(go);
  const timer = setInterval(go, RETRY_MS);
  stop = () => {
    off();
    clearInterval(timer);
    stop = null;
  };
  go();
}

/** Said wherever in the app the turn happens to go out, so it names the well. */
export function sailedLine(outcome: PassOutcome, partner: string): string {
  if (outcome.kind !== 'passed') return COPY.well.sailedLate;
  return outcome.effects.arrived ? COPY.well.sailedHome : COPY.well.sailed(partner);
}
