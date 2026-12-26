// Tide Question — every write this feature makes, and the services it tells about them. The rules live in
// logic.ts, deal.ts and updates.ts; the sealed bodies only ever pass through the seal kit's pair object.
import { ConflictError, OfflineError, db, now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { day as days, notify } from '@/core/services';
import type { NotifyOptions } from '@/core/services';
import { link } from '@/core/nav';
import { keep, moment, sendWave, unkeep } from '@/kits/us-common-kit';
import type { WaveResult } from '@/kits/us-common-kit';
import { getPrompt, markSeen, renderText } from '@/kits/us-prompt-kit';
import type { AnswerValue, Prompt } from '@/kits/us-prompt-kit';
import { SealError, removeTalkLater, saveForLater } from '@/kits/us-seal-kit';
import type { SealedPair } from '@/kits/us-seal-kit';
import { effectiveMark, isKept, keepable, labelOf, marksFor, milestoneFor, normDay, pairRank, sideLine, tidyAnswer, truncate } from './logic';
import {
  DAYS, DRAFTS, FEATURE, PAIR_MOMENT_WINDOW_MS, answerRef, dayPath, dayRef, dealFields, draftIdOf, milestoneRef, newDay,
  notifyKeys,
} from './model';
import type { DealFields, LocalDay, Mark, SetAside, TideAnswer, TideDay, TideDraft } from './model';
import { pairUpdate, settleUpdate, swapUpdate } from './updates';

export type Outcome = 'done' | 'noop' | 'offline';
export type Pair = Omit<SealedPair<TideAnswer>, 'state'>;

const report = (what: string) => (e: unknown): void => console.error(`[${FEATURE}] ${what} failed`, e);
const isOffline = (e: unknown): boolean => e instanceof OfflineError || (e instanceof SealError && e.code === 'offline');

/** The question as both of you would read it: refs, keepsakes and the talk-later list are shared. */
export const neutral = (text: string): string => renderText(text, { me: 'me', partner: 'your partner' });

export const allDays = (): TideDay[] => db.list<Partial<TideDay>>(DAYS).filter((d) => d.data).map((d) => normDay(d.id, d.data));
export const lookupDeal = (promptId: string): DealFields | undefined => {
  const p = getPrompt(promptId);
  return p && dealFields(p);
};

/** db.update with a compare-and-set function from updates.ts, which returns undefined for "leave it alone". */
async function changeDay(dayId: LocalDay, fn: (cur: Partial<TideDay> | undefined) => TideDay | undefined): Promise<Outcome> {
  let changed = false;
  try {
    await db.update<Partial<TideDay>>(DAYS, dayId, (cur) => {
      const next = fn(cur);
      changed = next !== undefined;                                    // runs again after a conflict: the last run counts
      return next;
    });
    return changed ? 'done' : 'noop';
  } catch (e) {
    if (e instanceof ConflictError) return 'noop';
    if (isOffline(e)) return 'offline';
    throw e;
  }
}

// ── the day's question ─────────────────────────────────────────────────────────────────────────────────────

/** Deal the day once, whichever phone gets there first. `pick` runs after both phones' history has loaded. */
export async function ensureDay(dayId: LocalDay, pick: () => Prompt | null): Promise<Outcome | 'empty'> {
  await db.load(DAYS);
  const cur = db.get<Partial<TideDay>>(DAYS, dayId)?.data;
  if (cur?.promptId) return 'noop';
  if (cur) return settleDay(dayId, pick);
  const p = pick();
  if (!p) return 'empty';
  try {
    await db.set<TideDay>(DAYS, dayId, newDay(dayId, p), { ifRev: 0 });
    return 'done';
  } catch (e) {
    if (e instanceof ConflictError) return settleDay(dayId, pick);      // the other phone was first: theirs it is
    if (isOffline(e)) return 'offline';
    throw e;
  }
}

/** Fill a doc that an offline answer created, or put the pinned question back (spec 4.2 step 4, 4.3). */
export function settleDay(dayId: LocalDay, pick: (() => Prompt | null) | null): Promise<Outcome> {
  const fresh = pick?.() ?? null;
  return changeDay(dayId, (cur) => settleUpdate(cur, dayId, lookupDeal, fresh && dealFields(fresh)));
}

export async function swapDay(dayId: LocalDay, expectedOldId: string, next: Prompt): Promise<Outcome> {
  const out = await changeDay(dayId, (cur) => swapUpdate(cur, dayId, expectedOldId, dealFields(next)));
  if (out === 'done') markSeen(expectedOldId, FEATURE, 'passed');
  return out;
}

// ── my private draft ───────────────────────────────────────────────────────────────────────────────────────

type DraftPatch = { [K in keyof Omit<TideDraft, 'v' | 'day'>]?: TideDraft[K] | null };

/**
 * Always a whole write with the private flag: a merge would leave fields of an older answer form behind, and could
 * create the document without the flag, which would show it to my partner.
 */
export async function writeDraft(dayId: LocalDay, me: string, patch: DraftPatch): Promise<void> {
  if (db.isLoading(DRAFTS)) await db.load(DRAFTS);
  const id = draftIdOf(dayId, me);
  const cur = db.get<TideDraft>(DRAFTS, id)?.data;
  const merged: Record<string, unknown> = { promptId: '', ...cur, ...patch, v: 1, day: dayId };
  const data = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== null && v !== undefined)) as unknown as TideDraft;
  await db.set<TideDraft>(DRAFTS, id, data, { private: true });
}

// ── answering ──────────────────────────────────────────────────────────────────────────────────────────────

const markPatch = (me: string, mark: Partial<Mark> | null): Partial<TideDay> => ({ answered: { [me]: mark as Mark | null } });

export interface AnswerCtx {
  day: TideDay;
  me: Member;
  partner: Member | null;
  prompt: Prompt;
  /** the sealed pair this answer goes into (see attemptPairId) */
  pair: Pair;
}

function tell(c: Pick<AnswerCtx, 'day' | 'partner'>, o: Pick<NotifyOptions, 'title' | 'body' | 'key'>): void {
  if (!c.partner) return;
  notify.partner({ feature: FEATURE, kind: 'gift', link: link(FEATURE, dayPath(c.day.day)), ...o }).catch(report('telling my partner'));
}
const clearNotice = (key: string): void => void notify.clear(key).catch(report('clearing a notice'));

/**
 * Tuck an answer in (null = "save this one for in person"). Plain writes only, so it works offline.
 * `again` marks an answer written after an earlier one was taken back: readable at once, and it pays nothing twice.
 */
export async function sealAnswer(c: AnswerCtx, value: AnswerValue | null, o: { teaser?: string; again?: boolean } = {}): Promise<void> {
  const { day, me, partner, prompt } = c;
  const tidy = value && tidyAnswer(value);
  const body: TideAnswer = {
    v: 1, promptId: prompt.id, form: tidy ? prompt.form : 'in-person', value: tidy, label: tidy ? labelOf(prompt, tidy) : '',
  };
  const theirsIn = effectiveMark(day, partner?.id) !== null;
  await c.pair.seal(body, o.teaser ? { teaser: o.teaser } : undefined);
  if (o.again) await c.pair.sendMineNow();
  const mark: Mark = {
    p: prompt.id, at: now(), on: days.today(),
    ...(tidy ? {} : { inPerson: true as const }), ...(o.again ? { early: true as const, redo: true as const } : {}),
    ...(theirsIn ? { second: true as const } : {}),
  };
  await db.merge<TideDay>(DAYS, day.day, markPatch(me.id, mark));
  const paid = db.get<TideDraft>(DRAFTS, draftIdOf(day.day, me.id))?.data?.paid === true;
  await writeDraft(day.day, me.id, { promptId: prompt.id, value: null, teaser: null, drifted: null, paid: true });
  markSeen(prompt.id, FEATURE);

  const title = neutral(day.promptText);
  if (!tidy) saveForLater(dayRef(day.day, title), title, 'in-person').catch(report('saving for in person'));
  if (day.pairedAt) return;                                            // written again after opening: no fuss
  // No key: a key would skip the kit's cap of one paid answer a day.
  if (!paid) moment('question.answered', { about: answerRef(day.day, me.id, title), quiet: day.depth >= 3 });
  if (!partner) return;
  clearNotice(notifyKeys.in(day.day, partner.id));
  clearNotice(notifyKeys.ahead(day.day, partner.id));
  if (theirsIn) tellReady(c);
  else if (o.again) tellAhead(c);
  else {
    const hint = o.teaser && day.depth < 3 ? `One-word hint: "${o.teaser}"` : 'Add yours whenever. They open together.';
    tell(c, { title: `${me.name} tucked an answer into the clamshell`, body: hint, key: notifyKeys.in(day.day, me.id) });
  }
}

const tellReady = (c: Pick<AnswerCtx, 'day' | 'partner'>): void =>
  tell(c, { title: 'Both answers are in', body: 'Two clamshells ready to open.', key: notifyKeys.ready(c.day.day) });
const tellAhead = (c: Pick<AnswerCtx, 'day' | 'partner' | 'me'>): void =>
  tell(c, { title: `${c.me.name} sent their answer ahead`, body: 'Read it any time.', key: notifyKeys.ahead(c.day.day, c.me.id) });

export async function editAnswer(c: AnswerCtx, value: AnswerValue): Promise<'done' | 'offline' | 'open'> {
  const tidy = tidyAnswer(value);
  const body: TideAnswer = { v: 1, promptId: c.prompt.id, form: c.prompt.form, value: tidy, label: labelOf(c.prompt, tidy) };
  return guarded(() => c.pair.editBeforeReveal(body));
}

async function guarded(work: () => Promise<void>): Promise<'done' | 'offline' | 'open'> {
  try {
    await work();
    return 'done';
  } catch (e) {
    if (isOffline(e)) return 'offline';
    if (e instanceof SealError && (e.code === 'already-open' || e.code === 'removed')) return 'open';
    throw e;
  }
}

/**
 * Before the reveal: the answer comes back into my private draft and leaves the shared world. `talkLater` are the
 * reminders my "save for in person" made; they were part of that answer, so they go with it.
 */
export async function takeBack(c: AnswerCtx, mine: TideAnswer | undefined, sentAhead: boolean, talkLater: readonly string[] = []): Promise<'done' | 'offline' | 'open'> {
  const out = await guarded(() => (sentAhead ? c.pair.removeMine() : c.pair.unsend()));
  if (out !== 'done') return out;
  await db.merge<TideDay>(DAYS, c.day.day, markPatch(c.me.id, null));
  await writeDraft(c.day.day, c.me.id, { promptId: c.prompt.id, value: mine?.value ?? null });
  clearNotice(notifyKeys.in(c.day.day, c.me.id));
  clearNotice(notifyKeys.ahead(c.day.day, c.me.id));
  for (const id of talkLater) removeTalkLater(id).catch(report('removing a reminder'));
  return 'done';
}

/** My partner may read mine before writing theirs. The caller has checked that we are online. */
export async function sendNow(c: AnswerCtx): Promise<'done' | 'offline' | 'open'> {
  const out = await guarded(() => c.pair.sendMineNow());
  if (out !== 'done') return out;
  await db.merge<TideDay>(DAYS, c.day.day, markPatch(c.me.id, { early: true }));
  clearNotice(notifyKeys.in(c.day.day, c.me.id));
  tellAhead(c);
  return 'done';
}

export async function wave(c: Pick<AnswerCtx, 'day' | 'me'>): Promise<WaveResult> {
  const out = await sendWave('left-you-something', dayRef(c.day.day, neutral(c.day.promptText)));
  if (out === 'sent' || out === 'held-for-quiet-hours') await db.merge<TideDay>(DAYS, c.day.day, markPatch(c.me.id, { waved: true }));
  return out;
}

/** The tide settled on another question: my answer to the old one goes into my private draft, unseen by my partner. */
export async function setAside(dayId: LocalDay, me: Member, pair: Pair, mine: TideAnswer | undefined, promptText: string): Promise<Outcome> {
  if (mine) {
    const v = mine.value;
    const text = v && (v.form === 'text' || v.form === 'finish') ? v.text : (v && 'note' in v && v.note) || '';
    const kept: SetAside = { promptId: mine.promptId, promptText, label: mine.form === 'in-person' ? 'Saved for in person' : mine.label, text, at: now() };
    await writeDraft(dayId, me.id, { setAside: kept, setAsideSeen: null });
    const out = await guarded(() => pair.unsend());
    if (out === 'offline') return 'offline';
  }
  await db.merge<TideDay>(DAYS, dayId, markPatch(me.id, null));
  clearNotice(notifyKeys.in(dayId, me.id));
  return 'done';
}

// ── pairing and the reveal ─────────────────────────────────────────────────────────────────────────────────

const announced = new Set<string>();

/** Once-only bookkeeping when both answers are in. Either phone may do it; the server lets one of them. */
export async function pairDay(dayId: LocalDay, me: Member, partner: Member): Promise<Outcome> {
  const out = await changeDay(dayId, (cur) => pairUpdate(cur, dayId, allDays(), now()));
  if (out !== 'done') return out;
  const day = allDays().find((d) => d.day === dayId);
  // Two answers sealed without knowing of each other (one was offline): nobody has said yet that both are in.
  if (day && !day.seen[partner.id] && !marksFor(day).some((m) => m.second)) tellReady({ day, partner });
  clearAsks(dayId, [me.id, partner.id]);
  await announcePair(dayId);
  return out;
}

/** "Add yours whenever" and "read it any time" have nothing left to ask once both answers are in. */
function clearAsks(dayId: LocalDay, from: readonly string[]): void {
  for (const id of from) {
    clearNotice(notifyKeys.in(dayId, id));
    clearNotice(notifyKeys.ahead(dayId, id));
  }
}

/** Empty my own inbox of notices that have been overtaken (see staleNotices). */
export const clearMine = (key: string): Promise<void> => notify.clear(key, { who: 'me' });

/** Rewards, counters and milestones of a paired day. Keyed everywhere, so repeating it is harmless. */
export async function announcePair(dayId: LocalDay): Promise<void> {
  const list = allDays();
  const day = list.find((d) => d.day === dayId);
  if (!day?.pairedAt || now() - day.pairedAt > PAIR_MOMENT_WINDOW_MS) return;
  const once = `${dayId}:${day.pairedAt}`;
  if (announced.has(once)) return;
  announced.add(once);
  const about = dayRef(dayId, neutral(day.promptText));
  moment('question.together', { about, quiet: true });
  if (day.pearlDay) moment('question.pair', { about });
  const n = milestoneFor(pairRank(day, list) ?? 0);
  if (n === null || list.some((d) => d.day !== dayId && d.milestone === n)) return;
  if (day.milestone !== n) await db.merge<TideDay>(DAYS, dayId, { milestone: n });
  moment('milestone.reached', { about: milestoneRef(n), text: `${n} questions answered together` });
}

export async function markOpened(dayId: LocalDay, me: Member, partner: Member | null): Promise<void> {
  if (!db.get<TideDay>(DAYS, dayId)?.data?.seen?.[me.id]) await db.merge<TideDay>(DAYS, dayId, { seen: { [me.id]: now() } });
  clearNotice(notifyKeys.ready(dayId));
  if (partner) clearAsks(dayId, [partner.id]);
}

// ── after the reveal ───────────────────────────────────────────────────────────────────────────────────────

export interface Bodies { mine: TideAnswer | undefined; theirs: TideAnswer | undefined }

/** My star. The first star on a Splash or Wade pair also puts it in the scrapbook, the last one takes it out. */
export async function setStar(day: TideDay, me: Member, partner: Member | null, bodies: Bodies, on: boolean): Promise<void> {
  const title = neutral(day.promptText);
  await db.merge<TideDay>(DAYS, day.day, { starred: { [me.id]: on ? true : null } });
  if (on && partner && keepable(day, bodies.mine, bodies.theirs)) {
    await keep({
      day: day.day, kind: 'answer', depth: day.depth, title: truncate(title, 80), by: 'both', source: dayRef(day.day, title),
      // Both of us read the scrapbook, so names are written out, each side as its author meant it.
      sides: {
        [me.id]: sideLine(bodies.mine, { me: me.name, partner: partner.name }),
        [partner.id]: sideLine(bodies.theirs, { me: partner.name, partner: me.name }),
      },
    });
  }
  const theirStar = partner ? day.starred[partner.id] === true : false;
  if (!on && !theirStar) await unkeep(dayRef(day.day, title));
}

/** Delete my side for both phones. The pair, the count and what it earned stay. */
export async function removeAnswer(c: AnswerCtx): Promise<'done' | 'offline' | 'open'> {
  const out = await guarded(() => c.pair.removeMine());
  if (out !== 'done') return out;
  // One write, so no phone ever shows a star on half a pair. Read afresh: my partner may have starred it meanwhile.
  const day = normDay(c.day.day, db.get<Partial<TideDay>>(DAYS, c.day.day)?.data ?? c.day);
  const kept = isKept(day);
  await db.merge<TideDay>(DAYS, day.day, {
    ...markPatch(c.me.id, null), ...(kept ? { starred: Object.fromEntries(Object.keys(day.starred).map((id) => [id, null])) } : {}),
  });
  if (kept) await unkeep(dayRef(day.day, neutral(day.promptText)));
  return 'done';
}

export async function markDayTalked(dayId: LocalDay): Promise<void> {
  await db.merge<TideDay>(DAYS, dayId, { talkedAt: now() });
}
