// Every write this module makes (spec 4.4 to 4.10). Plain sets and merges on deterministic ids: they work offline, and
// two phones doing the same thing write the same document. Nothing here waits for the network before the screen moves.
import { blobs, db, newId, now, session, type Json, type Member } from '@/core/sdk';
import { day as days, notify } from '@/core/services';
import { link } from '@/core/nav';
import { canHandoff, handoff, isKept, keep, setMySide, unkeep, type BlobId, type LocalDay } from '@/kits/us-common-kit';
import { markDone } from '@/kits/us-seal-kit';
import { drawThree, MAX_RESHAKES } from './logic/jar';
import { doneState, isFirst } from './logic/done';
import { planIdFor, roundsDone } from './logic/pile';
import { shortDay } from './copy';
import { doneRef, planRef } from './refs';
import {
  MINUTES, type CustomCardDoc, type DoneDoc, type DrawDoc, type Idea, type JarFilters, type PileDoc, type PlanDoc, type Row, type ScoutDoc,
} from './types';

export const FEATURE = 'us-dates';
export const COLL = {
  votes: 'us-dates.votes', // only through useBlindMatch
  ranks: 'us-dates.ranks', // only through useSealedPair
  custom: 'us-dates.custom',
  pile: 'us-dates.pile',
  plans: 'us-dates.plans',
  done: 'us-dates.done',
  draws: 'us-dates.draws',
  scouts: 'us-dates.scouts',
} as const;
export const SETTING = {
  deckFilter: 'us-dates.deckFilter', jarFilters: 'us-dates.jarFilters', credited: 'us-dates.credited',
  tellMatches: 'us-dates.tellMatches', feedTitles: 'us-dates.feedTitles',
} as const;

export const LIMIT = { title: 40, how: 180, line: 140, note: 80, scout: 5 } as const;

/** What a plan and a stamp remember of a card, so they outlive it. */
export type Snapshot = Pick<Idea, 'id' | 'title' | 'emoji' | 'cat'>;

const mine = (): Member => {
  const { me } = session.get();
  if (!me) throw new Error('us-dates: this needs a signed-in Raft');
  return me;
};
const theirs = (): Member | null => session.get().partner;

/** For writes nobody awaits. The platform rolls a refused one back and says so itself. */
function later(what: string, work: Promise<unknown>): void {
  work.catch((error: unknown) => console.warn(`us-dates: ${what} failed`, error));
}
const merge = (coll: string, id: string, patch: object): void => later(`writing ${coll}`, db.merge(coll, id, patch as Record<string, unknown>));
const set = (coll: string, id: string, data: object): void => later(`writing ${coll}`, db.set(coll, id, data as unknown as Json));

type Notice = { kind: 'gift' | 'turn' | 'info'; title: string; body?: string; path: string; key: string };
function tell({ path, ...rest }: Notice): void {
  if (theirs()) later('telling the partner', notify.partner({ feature: FEATURE, link: link(FEATURE, path), ...rest }));
}
export const forget = (key: string, who: 'both' | 'me' = 'both'): void => later('clearing a notice', notify.clear(key, { who }));

const rowsOf = <T>(coll: string): Map<string, T> => new Map(db.list<T>(coll).filter((d) => d.data).map((d) => [d.id, d.data]));
const doneNow = (): Map<string, DoneDoc> => rowsOf<DoneDoc>(COLL.done);

// ---------------------------------------------------------------------------------------------------- plans

const planBase = (idea: Snapshot, round: number): Omit<PlanDoc, 'day'> => ({
  v: 1, cardId: idea.id, round, title: idea.title, emoji: idea.emoji, cat: idea.cat, by: mine().id, at: now(),
});
export const calendarReady = (): boolean => canHandoff('us-calendar', 'new-event');

/** Pencil an idea in. With `calendar` the Calendar opens on a new event and tells the partner itself. */
export function schedule(idea: Snapshot & Pick<Idea, 'len'>, day: LocalDay, o: { fromDraw?: string; calendar?: boolean } = {}): string {
  const done = doneNow();
  const planId = planIdFor(idea.id, done);
  merge(COLL.plans, planId, { ...planBase(idea, roundsDone(idea.id, done) + 1), day, cancelledAt: null, ...(o.fromDraw ? { fromDraw: o.fromDraw } : {}) });
  if (o.calendar && calendarReady()) toCalendar(planId, idea, day);
  else {
    tell({
      kind: 'info', title: `${mine().name} pencilled in a date`, body: `${idea.title} · ${shortDay(day)}`,
      path: `/idea/${idea.id}`, key: `us-dates:plan:${planId}`,
    });
  }
  return planId;
}
export function toCalendar(planId: string, idea: Snapshot & Pick<Idea, 'len'>, day: LocalDay): void {
  merge(COLL.plans, planId, { onCalendar: true });
  handoff({
    to: 'us-calendar', action: 'new-event',
    draft: { title: idea.title, day, minutes: MINUTES[idea.len], kind: 'date', from: planRef(planId, idea) },
  });
}
export const movePlan = (planId: string, day: LocalDay): void => merge(COLL.plans, planId, { day, cancelledAt: null });
export function unpencil(planId: string): void {
  merge(COLL.plans, planId, { cancelledAt: now() });
  forget(`us-dates:plan:${planId}`);
}
export const keepPlanOffFeed = (planId: string, off: boolean): void => merge(COLL.plans, planId, { offFeed: off || null });

// --------------------------------------------------------------------------------------------------- stamps

export interface StampInput {
  line?: string;
  photo?: BlobId;
  /** the three below only count for the first paw print */
  day: LocalDay;
  first?: boolean;
  offFeed?: boolean;
}

const cleanLine = (line: string | undefined): string | null => line?.trim().slice(0, LIMIT.line).trim() || null;
const photosOf = (doc: DoneDoc): BlobId[] => Object.keys(doc.marks).sort().flatMap((id) => doc.sides?.[id]?.photo ?? []);

/** Put a stamp into the scrapbook, or bring its page up to date. */
function keepStamp(planId: string, doc: DoneDoc, line: string | null): void {
  const { id: me } = mine();
  const [first] = Object.keys(doc.marks);
  later('keeping a stamp', keep({
    kind: isFirst(doc) ? 'first' : 'date', day: doc.day, title: doc.title,
    by: doneState(doc) === 'both' ? 'both' : first ?? me, source: doneRef(planId, doc),
    photos: photosOf(doc), sides: line ? { [me]: line } : {},
  }));
}

/**
 * One paw print on a round. Whoever comes first sets the day, "a first" and "off the feed"; the second only adds a
 * paw, and a line or a photo when they like. The caller passes the plan id its sheet was opened for, so two phones
 * stamping the same evening never end up on two rounds.
 */
export function stamp(planId: string, idea: Snapshot, input: StampInput): void {
  const me = mine();
  const at = now();
  const round = Number(planId.slice(planId.lastIndexOf('_') + 1)) || 1;
  const line = cleanLine(input.line);
  const before = db.get<DoneDoc>(COLL.done, planId)?.data;
  const alive = before && !before.removedAt ? before : undefined;
  const second = alive !== undefined && Object.keys(alive.marks).some((id) => id !== me.id);

  // Every stamp has a plan. One made here has no day of its own: nothing was planned.
  if (!db.get(COLL.plans, planId)) merge(COLL.plans, planId, planBase(idea, round));

  const mark = { marks: { [me.id]: at }, sides: { [me.id]: { line, photo: input.photo ?? null, at } } };
  const fresh = {
    v: 1, planId, cardId: idea.id, round, title: idea.title, emoji: idea.emoji, cat: idea.cat, day: input.day,
    ...(input.first && round === 1 ? { firstBy: { [me.id]: true } } : {}), ...(input.offFeed ? { offFeedBy: { [me.id]: true } } : {}),
  };
  if (second) merge(COLL.done, planId, mark);
  else if (before?.removedAt) {
    const side = { ...(line ? { line } : {}), ...(input.photo ? { photo: input.photo } : {}), at };
    set(COLL.done, planId, { ...fresh, marks: mark.marks, sides: { [me.id]: side } });
  } else merge(COLL.done, planId, { ...fresh, ...mark });

  later('opening what waited for this date', markDone(planRef(planId, idea)));
  const doc = db.get<DoneDoc>(COLL.done, planId)?.data;
  // The partner may have thrown the page out of the scrapbook: a second paw does not dig it up again.
  if (doc && (!second || isKept(doneRef(planId)))) keepStamp(planId, doc, line);

  forget(`us-dates:plan:${planId}`);
  if (second) forget(`us-dates:done:${planId}`);
  else {
    tell({
      kind: 'gift', title: `${me.name} stamped a date in your passport`, body: `${idea.title}. Add your paw print?`,
      path: `/done/${planId}`, key: `us-dates:done:${planId}`,
    });
  }
}

/** My own line and photo on a stamp, later. A photo that was replaced goes last, when nothing points at it any more. */
export function editSide(planId: string, side: { line?: string; photo?: BlobId }): void {
  const { id: me } = mine();
  const line = cleanLine(side.line);
  const old = db.get<DoneDoc>(COLL.done, planId)?.data.sides?.[me]?.photo;
  merge(COLL.done, planId, { sides: { [me]: { line, photo: side.photo ?? null, at: now() } } });
  const doc = db.get<DoneDoc>(COLL.done, planId)?.data;
  if (doc && isKept(doneRef(planId))) {
    if (old !== side.photo) keepStamp(planId, doc, line);
    later('updating my line', setMySide(doneRef(planId), line));
  }
  if (old && old !== side.photo) dropPhoto(old);
}
export const dropPhoto = (id: BlobId): void => later('removing a photo', blobs.remove(id));

export function removeStamp(planId: string): void {
  merge(COLL.done, planId, { removedAt: now() });
  const ref = doneRef(planId);
  later('taking a stamp out of the scrapbook', setMySide(ref, null).then(() => unkeep(ref)));
  forget(`us-dates:done:${planId}`);
}
/** After two first stamps at the same moment, each phone kept the date as its own: make it both of yours. */
export const repairKeepsake = (planId: string, doc: DoneDoc): void => keepStamp(planId, doc, null);

/** Back into the pile for another round. A card that got there without a match or a jar counts as jar-found now. */
export function again(cardId: string, sourced: boolean): void {
  merge(COLL.pile, cardId, {
    v: 1, rounds: roundsDone(cardId, doneNow()) + 1, againAt: now(), tucked: null, tuckedAt: null,
    ...(sourced ? {} : { added: 'jar', addedAt: now() }),
  });
}

// ------------------------------------------------------------------------------------------------- the pile

export const tuck = (cardId: string): void => merge(COLL.pile, cardId, { v: 1, tucked: true, tuckedAt: now() } satisfies PileDoc);
export const bringBack = (cardId: string): void => merge(COLL.pile, cardId, { tucked: null, tuckedAt: null });
export const addFromJar = (cardId: string): void => merge(COLL.pile, cardId, { v: 1, added: 'jar', addedAt: now() } satisfies PileDoc);

export type CustomInput = Pick<CustomCardDoc, 'title' | 'emoji' | 'place' | 'cost' | 'len' | 'energy' | 'apart' | 'cat'> & { how?: string };

/** A new idea of our own, or a change to one. Returns its card id. */
export function saveCustom(input: CustomInput, id?: string): string {
  const how = input.how?.trim().slice(0, LIMIT.how) || null;
  const words = { ...input, title: input.title.trim().slice(0, LIMIT.title), how };
  if (id) {
    merge(COLL.custom, id, { ...words, editedAt: now() });
    return id;
  }
  const cardId = `c_${newId()}`;
  const me = mine();
  merge(COLL.custom, cardId, { v: 1, ...words, by: me.id, at: now() });
  tell({ kind: 'gift', title: `${me.name} put something in the Yes pile`, path: '/pile', key: `us-dates:own:${cardId}` });
  return cardId;
}
export function removeCustom(cardId: string): void {
  merge(COLL.custom, cardId, { deletedAt: now() });
  const planId = planIdFor(cardId, doneNow());
  const plan = db.get<PlanDoc>(COLL.plans, planId)?.data;
  if (plan?.day && !plan.cancelledAt) unpencil(planId);
  forget(`us-dates:own:${cardId}`);
}

// --------------------------------------------------------------------------------------------------- scouts

export const floatedToday = (scouts: Iterable<ScoutDoc>, me: string, today: LocalDay): ScoutDoc | undefined =>
  [...scouts].find((s) => s.by === me && days.key(s.at) === today);

export function floatScout(ids: readonly string[], note: string): string | null {
  const me = mine();
  const chosen = ids.slice(0, LIMIT.scout);
  if (chosen.length === 0 || floatedToday(rowsOf<ScoutDoc>(COLL.scouts).values(), me.id, days.today())) return null;
  const id = newId();
  const words = note.trim().slice(0, LIMIT.note);
  set(COLL.scouts, id, { v: 1, by: me.id, ids: chosen, ...(words ? { note: words } : {}), at: now() } satisfies ScoutDoc);
  tell({
    kind: 'gift', title: `${me.name} scouted ${chosen.length} date ${chosen.length === 1 ? 'idea' : 'ideas'} for you`,
    ...(words ? { body: words } : {}), path: `/deck?scout=${id}`, key: `us-dates:scout:${id}`,
  });
  return id;
}

/** The one gift line for the matches my own swipes just completed. */
export function announceMatches(ids: readonly string[], titleOf: (id: string) => string): void {
  const last = ids[ids.length - 1];
  if (last === undefined) return;
  tell({
    kind: 'gift', ...(ids.length === 1 ? { title: 'You both said yes', body: titleOf(last) } : { title: `${ids.length} ideas landed in your Yes pile` }),
    path: ids.length === 1 ? `/idea/${last}` : '/pile', key: `us-dates:match:${last}`,
  });
}

// -------------------------------------------------------------------------------------------------- the jar

export const drawKey = (session: string): string => `us-dates:draw:${session}`;

export interface ShakeInput {
  filters: JarFilters;
  pile: readonly Idea[];
  deck: readonly Idea[];
  myNoes: ReadonlySet<string>;
}

/**
 * Shake the jar. `from` is a draw this one follows: still being ordered, it is a reshake in the same session; with a
 * result, it is put behind us and a new session starts. Null when nothing at all fits; then nothing is written.
 */
export function shake(input: ShakeInput, from?: { draw: Row<DrawDoc>; ordering: boolean }): string | null {
  const id = newId();
  const old = from?.draw;
  const follows = from?.ordering === true && old !== undefined;
  if (follows && old.shake >= MAX_RESHAKES) return null;
  const prev = follows ? [...old.prev, ...old.cardIds] : [];
  const { cardIds, relaxed } = drawThree({ ...input, prev, seed: id });
  if (cardIds.length === 0) return null;
  const me = mine();
  const draw: DrawDoc = {
    v: 1, by: me.id, at: now(), filters: input.filters, relaxed, cardIds, prev,
    shake: (follows ? old.shake + 1 : 0) as DrawDoc['shake'], session: follows ? old.session : id,
  };
  // Both halves together: the other phone never sees the old draw closed without the new one.
  later('shaking the jar', db.batch([
    ...(old ? [{ op: 'merge' as const, coll: COLL.draws, id: old.id, patch: { closedAt: now(), closedReason: follows ? 'reshaken' : 'replaced' } }] : []),
    { op: 'set' as const, coll: COLL.draws, id, data: draw as unknown as Json },
  ]));
  if (cardIds.length > 1) tell({ kind: 'turn', title: `${me.name} shook the Date Jar`, body: `${cardIds.length === 3 ? 'Three' : 'Two'} ideas to put in order`, path: '/jar', key: drawKey(draw.session) });
  else if (follows) forget(drawKey(draw.session));
  return id;
}
export function closeDraw(draw: Row<DrawDoc>, reason: 'shelved' | 'superseded'): void {
  merge(COLL.draws, draw.id, { closedAt: now(), closedReason: reason });
  forget(drawKey(draw.session));
}
export function soloPick(draw: Row<DrawDoc>, cardId: string, title: string): void {
  const me = mine();
  merge(COLL.draws, draw.id, { solo: { by: me.id, cardId, at: now() } });
  forget(drawKey(draw.session));
  tell({ kind: 'info', title: `${me.name} went with '${title}' for tonight`, path: '/jar', key: `us-dates:result:${draw.id}` });
}
/** I sealed. The jar's notice is done with for me; when the partner's order was in already, for both. */
export const orderSealed = (draw: Row<DrawDoc>, complete: boolean): void => forget(drawKey(draw.session), complete ? 'both' : 'me');
/** My order completed the picture: say what came of it, once. */
export function announceResult(draw: Row<DrawDoc>, title: string | null): void {
  tell({ kind: 'info', title: title ? `The jar picked: ${title}` : 'The jar is ready', path: '/jar', key: `us-dates:result:${draw.id}` });
}
