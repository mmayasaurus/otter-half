// Everything a person can do in the Almanac besides opening gifts (./paths/claims.ts). Each function takes the
// store, so tests can act as either phone.
import { validateYourDay, normaliseHonours, YOUR_DAYS_MAX, nextOccurrence } from './calendar/yourdays';
import { ymd } from './calendar/dates';
import { raftDaysSoFar } from './calendar/raftday';
import { PATH_STEPS, pathById } from './content/paths';
import { TIDES } from './content/tides';
import type { Core } from './core';
import {
  COLL, MARK, type MarkDoc, type MineDoc, type PrepDoc, prepId, RAFT_DOC, RAFT_TAG, type RaftDayAnswerDoc, raftAnswerId, raftSealKey,
  type SettingsDoc, type YourDayDoc,
} from './docs';
import { catalogStatusOn } from './paths/tidegifts';
import { t } from './strings';
import type { AlmanacSettings, NoticeInput, YourDay } from './types';

export const ANSWER_MAX = 280;
export const NOTE_MAX = 500;

/** Notices never hold up what the person just did. Season news is dropped, not kept for later, while one of us is ashore. */
export async function send(core: Core, n: Omit<NoticeInput, 'moduleId'>): Promise<void> {
  try {
    if (n.cls === 'app' && core.ports().hold?.(n.kind)) return;
    await core.ports().notify?.({ ...n, moduleId: 'meta-seasons' });
  } catch (e) {
    console.warn('[almanac] a notice was not sent', e);
  }
}

/** Writes a mark unless it is there. True on the phone that wrote it. */
export async function mark(core: Core, id: string): Promise<boolean> {
  if (core.snap().marks.has(id)) return false;
  const doc: MarkDoc = { at: core.ports().now(), by: core.data.people().me?.id ?? '' };
  await core.data.set(COLL.marks, id, doc);
  return true;
}

/** What the catalog may sell stays there (4.13), also when the Raft moves to the other half of the year. */
export async function markCatalog(core: Core): Promise<void> {
  const { today, people, settings, marks } = core.snap();
  if (people.createdAt === null) return;
  const made = core.ports().localDay(undefined, people.createdAt);
  for (const { id, gift } of TIDES) {
    if (marks.has(MARK.catalog(id)) || catalogStatusOn(gift.itemRef, today, made, settings.hemisphere) !== 'catalog') continue;
    await mark(core, MARK.catalog(id));
  }
}

// ----- settings ---------------------------------------------------------------------------------------------

export async function saveSettings(core: Core, patch: Partial<Pick<AlmanacSettings, 'hemisphere' | 'names'>>): Promise<void> {
  const next: SettingsDoc = {};
  if (patch.hemisphere) next.hemisphere = patch.hemisphere;
  if (patch.names) next.names = patch.names;
  if (Object.keys(next).length === 0) return;
  if (next.hemisphere) await markCatalog(core);
  await core.data.merge(COLL.settings, RAFT_DOC, next);
}

/** The answer to the one question: writes both values and marks them as chosen. */
export async function confirmSeasons(core: Core, choice: Pick<AlmanacSettings, 'hemisphere' | 'names'>): Promise<void> {
  const me = core.data.people().me;
  await markCatalog(core);
  await core.data.merge(COLL.settings, RAFT_DOC, {
    hemisphere: choice.hemisphere, names: choice.names, confirmedAt: core.ports().now(), ...(me ? { confirmedBy: me.id } : null),
  });
}

export async function saveMine(core: Core, patch: MineDoc): Promise<void> {
  const me = core.data.people().me;
  if (me) await core.data.merge(COLL.mine, me.id, patch, { private: true });
}

// ----- paths ------------------------------------------------------------------------------------------------

/** Points the next steps at another path. Steps already earned stay where they are. */
export async function switchPath(core: Core, pathId: string): Promise<void> {
  const s = core.snap();
  if (!pathById(pathId)) throw new Error(`There is no path called "${pathId}"`);
  if (!s.paths.open) throw new Error('Season paths are not open yet');
  if ((s.paths.progress[pathId]?.steps ?? 0) >= PATH_STEPS) throw new Error('That path is already walked');
  const me = core.data.people().me;
  await core.data.merge(COLL.state, RAFT_DOC, {
    activePathId: pathId, pickedAt: core.ports().now(), ...(me ? { pickedBy: me.id } : null),
  });
}

// ----- Your Days --------------------------------------------------------------------------------------------

function cleanDay(d: Omit<YourDay, 'id'>): YourDayDoc {
  const doc: YourDayDoc = { label: d.label.trim(), month: d.month, day: d.day, kind: d.kind, honours: normaliseHonours(d) };
  if (d.year !== undefined) doc.year = d.year;
  return doc;
}

export async function addYourDay(core: Core, d: Omit<YourDay, 'id'>): Promise<YourDay | { error: 'full' | 'invalid' }> {
  await core.need(COLL.yourdays).catch(() => undefined);
  const s = core.snap();
  if (!validateYourDay(d, ymd(s.today).y)) return { error: 'invalid' };
  if (s.yourDays.length >= YOUR_DAYS_MAX) return { error: 'full' };
  const id = core.data.newId();
  const doc = cleanDay(d);
  await core.data.set(COLL.yourdays, id, doc);
  return { ...doc, id };
}

export async function updateYourDay(core: Core, id: string, patch: Partial<Omit<YourDay, 'id'>>): Promise<void> {
  const s = core.snap();
  const cur = s.yourDays.find((d) => d.id === id);
  if (!cur) throw new Error('That day is not on the list');
  const { id: _id, ...rest } = cur;
  const next = { ...rest, ...patch };
  if (!validateYourDay(next, ymd(s.today).y)) throw new Error('That day is not valid');
  // a whole replacement would undo the partner's edit of another field, so only what changed is merged
  const doc = cleanDay(next);
  const change: Record<string, unknown> = {};
  for (const k of ['label', 'kind', 'honours', 'year'] as const) {
    if (doc[k] !== cur[k]) change[k] = doc[k] ?? null;
  }
  // a date is one value: half of mine and half of the partner's would be a day neither of us chose
  if (doc.month !== cur.month || doc.day !== cur.day) Object.assign(change, { month: doc.month, day: doc.day });
  if (Object.keys(change).length > 0) await core.data.merge(COLL.yourdays, id, change);
}

export async function removeYourDay(core: Core, id: string): Promise<void> {
  await core.data.del(COLL.yourdays, id);
}

/** My private plan for the next time a day comes round. */
export async function savePrep(core: Core, d: YourDay, patch: Omit<PrepDoc, 'at'>): Promise<void> {
  const me = core.data.people().me;
  if (!me) return;
  const year = ymd(nextOccurrence(d, core.snap().today)).y;
  const doc: PrepDoc = { at: core.ports().now() };
  if (patch.note !== undefined) doc.note = patch.note.slice(0, NOTE_MAX);
  if (patch.dismissed !== undefined) doc.dismissed = patch.dismissed;
  await core.data.merge(COLL.prep, prepId(me.id, d.id, year), doc, { private: true });
}

// ----- Raft Day ---------------------------------------------------------------------------------------------

export interface RaftAnswers {
  mine: string | null;
  theirs: 'none' | 'sealed' | { text: string };
  revealed: boolean;
  /** Which of us wrote first; null until there is an answer. */
  first: 'me' | 'partner' | null;
  /** When the second answer reached the Raft; null before that. */
  completedAt: number | null;
}

export function raftAnswers(core: Core, n: number): RaftAnswers {
  const { me, partner } = core.data.people();
  const mineDoc = me ? core.data.get<RaftDayAnswerDoc>(COLL.raftday, raftAnswerId(n, me.id)) : undefined;
  const theirDoc = partner ? core.data.get<RaftDayAnswerDoc>(COLL.raftday, raftAnswerId(n, partner.id)) : undefined;
  const mine = mineDoc?.data?.text ?? null;
  const theirText = theirDoc && !theirDoc.locked ? theirDoc.data?.text : undefined;
  return {
    mine,
    theirs: !theirDoc ? 'none' : theirText === undefined ? 'sealed' : { text: theirText },
    revealed: mine !== null && theirText !== undefined,
    first: mineDoc && theirDoc
      ? (mineDoc.createdAt - theirDoc.createdAt || (me!.id < partner!.id ? -1 : 1)) < 0 ? 'me' : 'partner'
      : mineDoc ? 'me' : theirDoc ? 'partner' : null,
    completedAt: mineDoc && theirDoc ? Math.max(mineDoc.createdAt, theirDoc.createdAt) : null,
  };
}

/**
 * Both answers are in: nothing waits any more, on either phone, and whoever answered first hears that it opened. Each
 * member's phone does this once. Two people who sealed without knowing of each other have both sent an actionable
 * notice, and only the sender's phone is sure to clear it after it was sent.
 */
export async function settleRaftDay(core: Core, n: number, tell: boolean): Promise<void> {
  const { me } = core.data.people();
  if (!me || core.snap().marks.has(MARK.raftSettled(n, me.id))) return;
  await core.ports().resolve?.(RAFT_TAG.waiting(n), 'both');
  await mark(core, MARK.raftSettled(n, me.id));
  if (!tell) return;
  await send(core, {
    to: 'partner', cls: 'turn', kind: 'raftday.reveal', title: t('notice.reveal'), link: `/almanac/raft-days/${n}`, tag: RAFT_TAG.reveal(n),
  });
}

export async function answerRaftDay(core: Core, n: number, text: string): Promise<void> {
  const { me, partner } = core.data.people();
  const { pairedDay } = core.snap().settings;
  const clean = text.trim();
  if (!me || !partner || !pairedDay) throw new Error('Raft Days begin once you are both aboard');
  if (clean.length < 1 || clean.length > ANSWER_MAX) throw new Error(`An answer has 1 to ${ANSWER_MAX} characters`);
  if (n < 1 || n > raftDaysSoFar(core.snap().today, pairedDay)) throw new Error('That Raft Day has not come round yet');
  await core.need(COLL.raftday).catch(() => undefined);
  const before = raftAnswers(core, n);
  if (before.revealed) throw new Error('Both answers are in and stay as they are');
  const doc: RaftDayAnswerDoc = { n, text: clean, at: core.ports().now() };
  await core.data.set(COLL.raftday, raftAnswerId(n, me.id), doc, { sealed: raftSealKey(n) });
  if (before.mine !== null) return; // an edit: the partner already heard

  if (before.theirs === 'none') {
    await send(core, {
      to: 'partner', cls: 'turn', kind: 'raftday.answer', title: t('notice.answer', { me: me.name }), link: `/almanac/raft-days/${n}`,
      tag: RAFT_TAG.waiting(n), actionable: true,
    });
  } else {
    // the runner does it again if this fails; the answer itself is in
    await settleRaftDay(core, n, true).catch((e: unknown) => console.warn('[almanac] the notices of a Raft Day stay for now', e));
  }
}
