// Lantern Decks — the rules of a session, pure (spec sections 4 and 5). Nothing here reads the cache or the clock:
// every function gets what it needs, so the whole evening can be tested without a screen.
import type { AnswerForm, DealRef, Depth, DialDepth, LocalDay, MemberId, Pack, Prompt, Setting } from '@/kits/us-prompt-kit';

export const FEATURE = 'us-decks';
export const APART_PACK = 'deck-across-the-water';
export const DEEP_PACKS = ['deck-small-hours', 'deck-weather-report', 'deck-map-room', 'deck-roots-and-rings', 'deck-loose-change'];
export const SURPRISE = 'surprise';
export const DEEP_END = 'deep-end';

/** Forms that work out loud. No emoji (it does not read aloud) and no photo. */
export const TALK_FORMS: AnswerForm[] = ['text', 'finish', 'pick-one', 'pick-many', 'this-or-that', 'slider'];

export type DeckKey = string;                                   // a pack id | 'surprise' | 'deep-end'
export type Minutes = 5 | 10 | 15 | 25;
export const CARD_COUNT: Record<Minutes, number> = { 5: 3, 10: 5, 15: 7, 25: 10 };
export const LENGTHS: Minutes[] = [5, 10, 15, 25];
export const DEEP_LENGTHS: Minutes[] = [15, 25];
/** A deck needs this many cards to make an evening of it. */
export const MIN_PLAYABLE = 3;
export const DIVE_MINUTES = 15;

export const LIVE_MS = 24 * 60 * 60_000;
export const REWARD_MS = 120_000;
export const TALK_MAX_MS = 60 * 60_000;

export interface CardSnap {
  id: string;
  text: string;                                                 // the raw template; each phone renders it for its own reader
  depth: Depth;
  pack: string;
  source: 'pack' | 'custom' | 'echo';
  by: Record<MemberId, number>;                                 // whose phone has shown this position, and when
}

/** us-decks.sessions, id = sid. */
export interface SessionDoc {
  v: 1;
  sid: string;
  day: LocalDay;
  n: string;
  host: MemberId;
  mode: 'one-phone' | 'two-phones' | 'async';                   // v1 writes 'one-phone' only
  phase: 'live' | 'setup' | 'lined-up';                         // v1 writes 'live' only
  deck: DeckKey;
  deckTitle: string;
  deckEmoji: string;
  opts: { packs: string[]; minutes: Minutes; dive: boolean; setting: Setting; forms: AnswerForm[] };
  quiet: boolean;
  firstUp: MemberId;
  startedAt: number;
  at: number;
  flame?: { i: number; n: 0 | 1 | 2 };
  talk?: { i: number; since: number } | null;
  talkMs?: number;
  wrapped?: boolean;
  cards?: Record<string, CardSnap>;                             // key 'c<index>'; present = reached
  together?: boolean;
  endedAt?: number;
  endedHow?: 'finished' | 'empty';
  count?: number;
  deletedAt?: number;
}

/** us-decks.hearts, id = `${promptId}.${memberId}`. */
export interface HeartDoc { v: 1; promptId: string; by: MemberId; at: number; prompt: Prompt; sid?: string }

/** us-decks.progress, id = pack id. */
export interface ProgressDoc { v: 1; talked: Record<string, number>; round?: number; litAt?: number; lanterns?: number }

export interface Prefs { minutes: Minutes; textSize: 'table' | 'full'; keepAwake: boolean; listenHints: boolean }
export const DEFAULT_PREFS: Prefs = { minutes: 10, textSize: 'table', keepAwake: true, listenHints: true };

// ── ids ─────────────────────────────────────────────────────────────────────

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SID = /^(\d{4})(\d{2})(\d{2})-([a-z2-9]{6})$/;

/** Six letters nobody has to read out. The source of randomness is an argument so that tests can choose it. */
export function mintN(random: (into: Uint8Array<ArrayBuffer>) => Uint8Array = (into) => crypto.getRandomValues(into)): string {
  let out = '';
  // Bytes past the last full round of the alphabet are thrown away: every letter stays equally likely.
  const limit = 256 - (256 % ALPHABET.length);
  while (out.length < 6) {
    for (const byte of random(new Uint8Array(12))) {
      if (byte < limit && out.length < 6) out += ALPHABET[byte % ALPHABET.length];
    }
  }
  return out;
}

export function mintSid(day: LocalDay, n: string): string {
  return `${day.replaceAll('-', '')}-${n}`;
}

export function parseSid(sid: string): { day: LocalDay; n: string } | null {
  const m = SID.exec(sid);
  return m ? { day: `${m[1]}-${m[2]}-${m[3]}`, n: m[4]! } : null;
}

export function refOf(s: Pick<SessionDoc, 'day' | 'n'>): DealRef {
  return { scope: FEATURE, day: s.day, n: s.n };
}

// ── decks and depth ─────────────────────────────────────────────────────────

export function settingFor(deck: DeckKey, apartMode: boolean): Setting {
  return deck === APART_PACK || apartMode ? 'apart' : 'same-room';
}

export function resolvePacks(deck: DeckKey, allDeckPackIds: readonly string[], setting: Setting): string[] {
  if (deck === SURPRISE) return allDeckPackIds.filter((id) => id !== APART_PACK || setting === 'apart');
  if (deck === DEEP_END) return DEEP_PACKS.slice();
  return [deck];
}

export function isKnownDeck(deck: DeckKey, allDeckPackIds: readonly string[]): boolean {
  return deck === SURPRISE || deck === DEEP_END || allDeckPackIds.includes(deck);
}

export function lengthsFor(deck: DeckKey): Minutes[] {
  return deck === DEEP_END ? DEEP_LENGTHS : LENGTHS;
}

/** My last choice, or the nearest one this deck offers. */
export function startMinutes(deck: DeckKey, last: number): Minutes {
  const lengths = lengthsFor(deck);
  return lengths.find((m) => m === last) ?? lengths.find((m) => m >= last) ?? lengths[lengths.length - 1]!;
}

export function deckMaxOf(packs: readonly string[], all: readonly Pick<Pack, 'id' | 'depths'>[]): Depth {
  return all.reduce<Depth>((max, p) => (packs.includes(p.id) && p.depths[1] > max ? p.depths[1] : max), 1);
}

export function previewDepth(effective: DialDepth, minutes: Minutes, diveAgreed: boolean, deckMax: Depth): Depth {
  let d: number = Math.min(effective, minutes === 5 ? 2 : 3);
  if (diveAgreed && minutes >= DIVE_MINUTES) d = 4;
  return Math.min(d, deckMax) as Depth;
}

export function diveOffered(minutes: Minutes, deckMax: Depth): boolean {
  return minutes >= DIVE_MINUTES && deckMax === 4;
}

export function deepEndOpen(effective: DialDepth, diveAgreed: boolean): boolean {
  return effective === 3 || diveAgreed;
}

export function isQuiet(deck: DeckKey, dive: boolean): boolean {
  return deck === DEEP_END || dive;
}

// ── the flame ───────────────────────────────────────────────────────────────

/** Who holds the flame on card one: whoever did not last time. Deleted evenings count, or the turn could repeat. */
export function nextFirstUp(sessions: readonly Pick<SessionDoc, 'firstUp' | 'startedAt'>[], me: MemberId, partner: MemberId | null): MemberId {
  if (!partner) return me;
  let last: Pick<SessionDoc, 'firstUp' | 'startedAt'> | null = null;
  for (const s of sessions) if (!last || s.startedAt > last.startedAt) last = s;
  return last && last.firstUp === partner ? me : partner;       // the first time ever, the guest goes first
}

/** The other of the two; null when there is nobody else on the Raft. */
export function otherOf(who: MemberId, me: MemberId, partner: MemberId | null): MemberId | null {
  return who === me ? partner : me;
}

export function firstFor(s: Pick<SessionDoc, 'firstUp'>, i: number, me: MemberId, partner: MemberId | null): MemberId | null {
  return i % 2 === 0 ? s.firstUp : otherOf(s.firstUp, me, partner);
}

export function flameStep(s: Pick<SessionDoc, 'flame'>, i: number): 0 | 1 | 2 {
  return s.flame?.i === i ? s.flame.n : 0;
}

export function nextFlame(n: 0 | 1 | 2): 0 | 1 | 2 {
  return n === 0 ? 1 : 2;
}

// ── the cursor ──────────────────────────────────────────────────────────────

export function clampCursor(at: number, count: number): number {
  return Math.max(0, Math.min(Math.trunc(at) || 0, count - 1));
}

export interface CursorPatch { at: number; flame: { i: number; n: 0 }; talk: null }

/** The one write that moves the evening on, or null when it would change nothing. Absolute, so two taps make one step. */
export function cursorPatch(at: number, to: number, count: number): CursorPatch | null {
  const j = clampCursor(to, count);
  return j === at ? null : { at: j, flame: { i: j, n: 0 }, talk: null };
}

export function talkElapsed(since: number, now: number): number {
  return Math.max(0, Math.min(now - since, TALK_MAX_MS));
}

// ── what happened ───────────────────────────────────────────────────────────

export interface ReachedCard { i: number; card: CardSnap }

export function reached(s: Pick<SessionDoc, 'cards'>): ReachedCard[] {
  return Object.entries(s.cards ?? {})
    .map(([key, card]) => ({ i: Number(key.slice(1)), card }))
    .filter((r) => Number.isInteger(r.i) && r.i >= 0 && typeof r.card?.id === 'string')
    .sort((a, b) => a.i - b.i);
}

export function unreached(s: Pick<SessionDoc, 'cards'>, count: number): number[] {
  return Array.from({ length: count }, (_, i) => i).filter((i) => !s.cards?.[`c${i}`]);
}

export function snapOf(prompt: Pick<Prompt, 'id' | 'text' | 'depth' | 'pack'>, source: CardSnap['source'], who: MemberId, now: number): CardSnap {
  return { id: prompt.id, text: prompt.text, depth: prompt.depth, pack: prompt.pack, source, by: { [who]: now } };
}

/** What this phone still has to say about the card at `i`, or null when the session already knows. */
export function stampFor(s: Pick<SessionDoc, 'cards'>, i: number, snap: CardSnap): CardSnap | null {
  const old = s.cards?.[`c${i}`];
  return old && old.id === snap.id && Object.keys(snap.by).every((who) => old.by?.[who] != null) ? null : snap;
}

/** The session as it will read once that stamp has landed (a merge: earlier stamps on the position stay). */
export function withStamp<S extends Pick<SessionDoc, 'cards'>>(s: S, i: number, snap: CardSnap): S {
  const key = `c${i}`;
  return { ...s, cards: { ...s.cards, [key]: { ...snap, by: { ...s.cards?.[key]?.by, ...snap.by } } } };
}

/** The partner's phone has shown at least one card of this session. */
export function isDuo(s: Pick<SessionDoc, 'cards'>, partner: MemberId | null): boolean {
  return partner !== null && reached(s).some(({ card }) => card.by?.[partner] != null);
}

/** Both phones clearly followed along: each showed at least half of the cards. */
export function togetherByPhones(s: Pick<SessionDoc, 'cards'>, count: number, me: MemberId, partner: MemberId | null): boolean {
  if (!partner || count < 1) return false;
  const cards = reached(s);
  const need = Math.ceil(count / 2);
  return [me, partner].every((who) => cards.filter(({ card }) => card.by?.[who] != null).length >= need);
}

export function qualifies(s: Pick<SessionDoc, 'cards' | 'endedHow' | 'endedAt' | 'startedAt' | 'count'>): boolean {
  if (s.endedHow !== 'finished' || s.endedAt === undefined) return false;
  const n = reached(s).length;
  return n >= Math.max(1, Math.min(MIN_PLAYABLE, s.count ?? MIN_PLAYABLE)) && s.endedAt - s.startedAt >= REWARD_MS;
}

export function isLive(s: Pick<SessionDoc, 'endedAt' | 'deletedAt' | 'startedAt'>, now: number): boolean {
  return !s.endedAt && !s.deletedAt && now - s.startedAt < LIVE_MS;
}

/** Written by a newer app than this one: look, but do not touch. */
export function isFromLater(s: { v: number; mode: string; phase: string }): boolean {
  return s.v > 1 || s.mode !== 'one-phone' || s.phase !== 'live';
}

export function newestLive(sessions: readonly SessionDoc[], now: number): SessionDoc | null {
  return sessions.filter((s) => isLive(s, now) && s.phase === 'live').sort((a, b) => b.startedAt - a.startedAt)[0] ?? null;
}

/** Evenings for the log: over (or drifted) and with something in them, newest first. */
export function logOf(sessions: readonly SessionDoc[], now: number): SessionDoc[] {
  return sessions.filter((s) => !s.deletedAt && !isLive(s, now) && reached(s).length > 0).sort((a, b) => b.startedAt - a.startedAt);
}

export function aboutMinutes(ms: number): string {
  if (ms < 90_000) return 'a couple of minutes';
  const n = Math.round(ms / 60_000);
  return n > 90 ? 'a long while' : `about ${n} minutes`;
}

export function cardsWord(n: number): string {
  return `${n} ${n === 1 ? 'card' : 'cards'}`;
}

/** "5 cards · about 20 minutes"; a drifted evening has no end, so it only names its cards. */
export function summaryLine(s: Pick<SessionDoc, 'cards' | 'endedAt' | 'startedAt'>): string {
  const n = cardsWord(reached(s).length);
  return s.endedAt ? `${n} · ${aboutMinutes(s.endedAt - s.startedAt)}` : n;
}

export interface Totals { evenings: number; cards: number; minutes: number; hearts: number; ours: number }

export function totals(sessions: readonly SessionDoc[], hearts: readonly Pick<HeartDoc, 'promptId' | 'by'>[]): Totals {
  const out: Totals = { evenings: 0, cards: 0, minutes: 0, hearts: hearts.length, ours: 0 };
  for (const s of sessions) {
    const n = s.deletedAt ? 0 : reached(s).length;
    if (n === 0) continue;
    out.evenings += 1;
    out.cards += n;
    out.minutes += Math.max(0, Math.floor(((s.endedAt ?? s.startedAt) - s.startedAt) / 60_000));
  }
  const by = new Map<string, Set<MemberId>>();
  for (const h of hearts) by.set(h.promptId, (by.get(h.promptId) ?? new Set()).add(h.by));
  for (const who of by.values()) if (who.size >= 2) out.ours += 1;
  return out;
}

export function totalsLine(t: Totals): string {
  const say = (n: number, one: string): string => `${n} ${n === 1 ? one : `${one}s`}`;
  return [say(t.evenings, 'evening'), say(t.cards, 'card'), ...(t.hearts > 0 ? [say(t.hearts, 'heart')] : [])].join(' · ');
}
