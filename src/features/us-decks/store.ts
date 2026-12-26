// Lantern Decks — everything this module writes, and the hooks that read it back. The only file that touches `db`.
// Every write is plain and optimistic, so an evening works without a connection; nothing here compares and sets.
import { useMemo } from 'react';
import { db, now, useCollection, useDoc } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import { hasMoment, moment } from '@/kits/us-common-kit';
import type { UsRef } from '@/kits/us-common-kit';
import { markSeen, renderText } from '@/kits/us-prompt-kit';
import type { DealtCard, MemberId, Prompt } from '@/kits/us-prompt-kit';
import { heartId } from './hearts';
import {
  CARD_COUNT, DEFAULT_PREFS, FEATURE, TALK_FORMS, isQuiet, mintSid, nextFirstUp, qualifies, talkElapsed,
} from './session';
import type { CardSnap, CursorPatch, HeartDoc, Minutes, Prefs, ProgressDoc, SessionDoc } from './session';
import type { Setting } from '@/kits/us-prompt-kit';

const SESSIONS = `${FEATURE}.sessions`;
const HEARTS = `${FEATURE}.hearts`;
const PROGRESS = `${FEATURE}.progress`;
/** Long enough for the other phone to have dropped the deal, so it cannot mark the same cards the other way (K2). */
const PASS_AFTER_MS = 1500;

export const report = (what: string) => (error: unknown): void => console.error(`[${FEATURE}] ${what} failed`, error);

// ── reading ─────────────────────────────────────────────────────────────────

export function useSessions(): { sessions: SessionDoc[]; loading: boolean } {
  const { docs, loading } = useCollection<SessionDoc>(SESSIONS);
  return useMemo(() => ({ sessions: docs.flatMap((d) => (d.data ? [d.data] : [])), loading }), [docs, loading]);
}

export function useOneSession(sid: string | null): { session: SessionDoc | undefined; loading: boolean } {
  const { data, loading } = useDoc<SessionDoc>(SESSIONS, sid);
  return { session: data ?? undefined, loading };
}

export function useHearts(): HeartDoc[] {
  const { docs } = useCollection<HeartDoc>(HEARTS);
  return useMemo(() => docs.flatMap((d) => (d.data ? [d.data] : [])), [docs]);
}

/** Has each of these two lit a heart on this card? */
export function useCardHearts(promptId: string, me: MemberId, partner: MemberId | null): { mine: boolean; theirs: boolean } {
  const mine = useDoc<HeartDoc>(HEARTS, heartId(promptId, me)).doc !== undefined;
  const theirs = useDoc<HeartDoc>(HEARTS, partner ? heartId(promptId, partner) : null).doc !== undefined;
  return { mine, theirs };
}

/** How many cards of each pack the two of you have talked through. */
export function useProgress(): Record<string, number> {
  const { docs } = useCollection<ProgressDoc>(PROGRESS);
  return useMemo(() => Object.fromEntries(docs.map((d) => [d.id, Object.keys(d.data?.talked ?? {}).length])), [docs]);
}

export function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void] {
  const [stored, save] = useMySetting<Partial<Prefs>>(`${FEATURE}.prefs`, DEFAULT_PREFS);
  const prefs = useMemo(() => ({ ...DEFAULT_PREFS, ...stored }), [stored]);
  return [prefs, (patch) => void save({ ...prefs, ...patch }).catch(report('saving a setting'))];
}

export function useIntroSeen(): [boolean, (seen: boolean) => void] {
  const [seen, save] = useMySetting<boolean>(`${FEATURE}.introSeen`, false);
  return [seen, (value) => void save(value).catch(report('saving a setting'))];
}

// ── a session ───────────────────────────────────────────────────────────────

export interface StartInput {
  day: string;
  n: string;
  me: MemberId;
  partner: MemberId | null;
  sessions: readonly SessionDoc[];
  deck: { key: string; title: string; emoji: string };
  packs: string[];
  minutes: Minutes;
  dive: boolean;
  setting: Setting;
}

export function startSession(o: StartInput): string {
  const sid = mintSid(o.day, o.n);
  const doc: SessionDoc = {
    v: 1, sid, day: o.day, n: o.n, host: o.me, mode: 'one-phone', phase: 'live',
    deck: o.deck.key, deckTitle: o.deck.title, deckEmoji: o.deck.emoji,
    opts: { packs: o.packs, minutes: o.minutes, dive: o.dive, setting: o.setting, forms: TALK_FORMS },
    quiet: isQuiet(o.deck.key, o.dive), firstUp: nextFirstUp(o.sessions, o.me, o.partner), startedAt: now(), at: 0,
  };
  db.set<SessionDoc>(SESSIONS, sid, doc).catch(report('lighting a lantern'));
  return sid;
}

const change = (sid: string, patch: Record<string, unknown>, what: string): void =>
  void db.merge(SESSIONS, sid, patch as Json).catch(report(what));

export const moveCursor = (sid: string, patch: CursorPatch): void => change(sid, { ...patch }, 'turning a card');
export const passFlame = (sid: string, i: number, n: 0 | 1 | 2): void => change(sid, { flame: { i, n } }, 'passing the flame');
export const openTalk = (sid: string, i: number): void => change(sid, { talk: { i, since: now() } }, 'dimming the lights');

/** Straight to the closing card: even a short evening lands softly. */
export const wrapUp = (sid: string, count: number): void =>
  change(sid, { at: count - 1, flame: { i: count - 1, n: 0 }, talk: null, wrapped: true }, 'wrapping up');

export function closeTalk(sid: string, since: number): void {
  const spent = talkElapsed(since, now());
  if (spent > 0) db.inc(SESSIONS, sid, 'talkMs', spent).catch(report('adding up the talking'));
  change(sid, { talk: null }, 'going back to the cards');
}

export const stampCard = (sid: string, i: number, snap: CardSnap, count: number): void =>
  change(sid, { cards: { [`c${i}`]: { ...snap } }, count }, 'noting a card');

export const endEmpty = (sid: string): void => change(sid, { endedAt: now(), endedHow: 'empty', count: 0 }, 'putting a lantern away');

export const removeFromLog = (sid: string): void => change(sid, { deletedAt: now() }, 'removing an evening');

export function finishSession(sid: string, o: { together: boolean; count: number; unreachedIds: string[] }): void {
  change(sid, { endedAt: now(), endedHow: 'finished', together: o.together, count: o.count, talk: null }, 'blowing out the lantern');
  if (o.unreachedIds.length === 0) return;
  // Not tied to a screen: it has to happen even if the recap is closed at once.
  setTimeout(() => {
    for (const id of o.unreachedIds) markSeen(id, FEATURE, 'passed');
  }, PASS_AFTER_MS);
}

export const sessionRef = (s: Pick<SessionDoc, 'sid' | 'deckTitle'>): UsRef =>
  ({ module: FEATURE, kind: 'session', id: s.sid, title: s.deckTitle, emoji: '🏮' });

/** Tells the Raft about a finished evening. Returns whether this phone should celebrate: the first one today, and not a quiet one. */
export function announceEnd(s: SessionDoc): boolean {
  if (!qualifies(s)) return false;
  const about = sessionRef(s);
  moment('deck.session', { about, quiet: s.quiet });
  if (!s.together) return false;
  const key = day.today();
  const first = !hasMoment('deck.session-together', key);
  moment('deck.session-together', { key, about, quiet: s.quiet });
  return first && !s.quiet;
}

// ── cards ───────────────────────────────────────────────────────────────────

/** `by` says whose heart it is: on one shared phone I light my partner's for them. */
export function setHeart(prompt: Prompt, by: MemberId, on: boolean, sid?: string): void {
  const id = heartId(prompt.id, by);
  const write = on
    ? db.set<HeartDoc>(HEARTS, id, { v: 1, promptId: prompt.id, by, at: now(), prompt, ...(sid ? { sid } : {}) })
    : db.del(HEARTS, id);
  Promise.resolve(write).catch(report('lighting a heart'));
}

/** A card the two of you talked through. The first time counts; it never goes down. */
export function recordTalked(prompt: Pick<Prompt, 'id' | 'pack'>, source: DealtCard['source']): void {
  if (source !== 'pack' || db.get<ProgressDoc>(PROGRESS, prompt.pack)?.data?.talked?.[prompt.id] !== undefined) return;
  db.merge<ProgressDoc>(PROGRESS, prompt.pack, { v: 1, talked: { [prompt.id]: now() } }).catch(report('noting progress'));
}

/** The words of a card that read right on both phones, for a list you share. */
export function neutralText(text: string): string {
  return renderText(text, { me: 'me', partner: 'my partner' });
}

export function cardRef(promptId: string, text: string): UsRef {
  return { module: FEATURE, kind: 'card', id: promptId, title: neutralText(text).slice(0, 60), emoji: '🏮' };
}

/** How many cards the shelf may promise before the deal has been counted. */
export const plannedCount = (s: SessionDoc): number => s.count ?? CARD_COUNT[s.opts.minutes] ?? 1;
