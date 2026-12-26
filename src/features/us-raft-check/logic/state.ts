// What the documents add up to: which card Home shows, what counts, this week's wishes, the paddle, the log
// (spec 4.2, 4.7, 4.8, 3.5, 3.8). Pure: the clock, me and the partner are passed in.
import { rng } from '@/core/gamekit';
import type { Answer, Ask, Check, HalfBody, MemberId, Mode, PairLike, Pairs, Side, Week } from '../types';
import { WEEK_MS, answerable, byNewest, parseId } from './ids';

export const ROOM_IDLE_MS = 12 * 3_600_000;
export const PEARL_MIN_MS = 120_000;
export const LOG_CARD_AFTER_MS = WEEK_MS;

/** Documents a newer app wrote. They are shown as "update the app", never interpreted. */
export const isReadable = (c: Check): boolean => c.data.v === 1 && (c.data.mode === 'own' || c.data.mode === 'room') && parseId(c.id) !== null;

const bothAt = (c: Check): number[] => Object.values(c.data.at ?? {}).filter((t): t is number => typeof t === 'number');

/** A room session nobody touched for 12 hours counts as set aside; nothing is written and nobody is told. */
export function isActiveRoom(c: Check, now: number): boolean {
  const r = c.data.room;
  return c.data.mode === 'room' && !!r && !c.data.deletedAt && r.endedAt === undefined
    && now < Math.max(r.lastAt, r.breather?.backAt ?? 0) + ROOM_IDLE_MS;
}
export const activeRoom = (checks: readonly Check[], now: number): Check | undefined =>
  checks.filter((c) => isReadable(c) && isActiveRoom(c, now)).sort((a, b) => (b.data.room?.lastAt ?? 0) - (a.data.room?.lastAt ?? 0))[0];

/** Finished by both. A deleted own check may have an emptied pair, so its two `at` stamps vouch for it. */
export function isComplete(c: Check, pair?: PairLike): boolean {
  if (!isReadable(c)) return false;
  if (c.data.mode === 'room') return c.data.room?.endedHow === 'finished' && c.data.room.together === true;
  if (c.data.deletedAt && bothAt(c).length >= 2) return true;
  return !!pair && (pair.status === 'both' || pair.status === 'revealed') && pair.waiting !== 'sync';
}
/** When it finished: the second half going in, or the end of the session. */
export function completedAt(c: Check): number {
  return c.data.mode === 'room' ? c.data.room?.endedAt ?? 0 : Math.max(0, ...bothAt(c));
}
/** Both within the same week (own), or two minutes of actually sitting down together (room). */
export function countsForPearls(c: Check, pair?: PairLike): boolean {
  if (!isComplete(c, pair)) return false;
  if (c.data.mode === 'room') return (c.data.room?.endedAt ?? 0) - (c.data.room?.startedAt ?? 0) >= PEARL_MIN_MS;
  const [a, b] = bothAt(c);
  return a !== undefined && b !== undefined && Math.abs(a - b) <= WEEK_MS;
}

// ── Home ─────────────────────────────────────────────────────────────────────────────────────────────────

export type HomeState =
  | { kind: 'fresh' | 'resume' }
  | { kind: 'breather' | 'room-here' | 'room-there' | 'ready' | 'answer' | 'waiting' | 'done'; check: Check };

export interface HomeInput {
  checks: readonly Check[];
  pairs: Pairs;
  me: MemberId;
  partner: MemberId | undefined;
  now: number;
  week: Week;
  hasDraft: boolean;
}

export function homeState({ checks: all, pairs, me, partner, now, week, hasDraft }: HomeInput): HomeState {
  const checks = all.filter((c) => isReadable(c) && !c.data.deletedAt).sort(byNewest);
  const room = activeRoom(checks, now);
  if (room) return { kind: room.data.room?.breather ? 'breather' : room.data.room?.host === me ? 'room-here' : 'room-there', check: room };
  const own = checks.filter((c) => c.data.mode === 'own');
  const ready = own.find((c) => {
    const p = pairs.get(c.id);
    return p?.status === 'both' && p.waiting === undefined;
  });
  if (ready) return { kind: 'ready', check: ready };
  // `at` can lag behind the halves themselves (another phone, a crash): the halves are the truth.
  const open = own.filter((c) => !pairs.get(c.id)?.mine && !pairs.get(c.id)?.theirs?.removed);
  const answer = answerable(open, me, partner, now);
  if (answer) return { kind: 'answer', check: answer };
  if (hasDraft) return { kind: 'resume' };
  const waiting = own.find((c) => {
    const mine = c.data.at?.[me] ?? pairs.get(c.id)?.mine?.sealedAt;
    const theirs = (partner && c.data.at?.[partner] !== undefined) || pairs.get(c.id)?.theirs;
    return mine !== undefined && !theirs && !pairs.get(c.id)?.mine?.removed && now - mine <= WEEK_MS;
  });
  if (waiting) return { kind: 'waiting', check: waiting };
  const done = checks.filter((c) => c.data.week === week && isComplete(c, pairs.get(c.id))).sort((a, b) => completedAt(b) - completedAt(a))[0];
  return done ? { kind: 'done', check: done } : { kind: 'fresh' };
}

// ── wishes ───────────────────────────────────────────────────────────────────────────────────────────────

export type Wish = { by: MemberId; ask: Ask; checkId: string };
export const hasAsk = (ask: Ask | undefined): ask is Ask => !!ask && (ask.currents.length > 0 || !!ask.line?.trim());

/** Each person's ask from the newest check that finished or opened for me within a week. */
export function wishes(checks: readonly Check[], pairs: Pairs, me: MemberId, partner: MemberId | undefined, now: number): Wish[] {
  let newest: { check: Check; at: number } | null = null;
  for (const check of checks) {
    if (!isReadable(check) || check.data.deletedAt) continue;
    const pair = pairs.get(check.id);
    const at = check.data.mode === 'room' ? (check.data.room?.endedHow === 'finished' ? check.data.room.endedAt : undefined)
      : pair?.theirs?.body && pair.seenAt !== undefined ? pair.seenAt
        : isComplete(check, pair) ? completedAt(check) : undefined;
    if (at !== undefined && now - at <= WEEK_MS && (!newest || at > newest.at)) newest = { check, at };
  }
  if (!newest) return [];
  const { check } = newest;
  const pair = pairs.get(check.id);
  const askOf = (who: MemberId): Ask | undefined => {
    if (check.data.mode === 'room') return check.data.sides?.[who]?.ask;
    if (who === me) return pair?.mine?.body?.ask;
    return pair?.seenAt !== undefined ? pair.theirs?.body?.ask : undefined;
  };
  return [partner, me].flatMap((who) => {
    const ask = who ? askOf(who) : undefined;
    return who && hasAsk(ask) ? [{ by: who, ask, checkId: check.id }] : [];
  });
}

// ── the paddle ───────────────────────────────────────────────────────────────────────────────────────────

export const NOTCH_SHAPES = 8;
export const NOTCH_DEPTHS = 5;
export const NOTCHES_DRAWN = 24;
export const RING_EVERY = 12;

/** One id per finished check, oldest first. Deleted checks stay in: the number only goes up. */
export const notchesOf = (checks: readonly Check[], pairs: Pairs): string[] =>
  checks.filter((c) => isComplete(c, pairs.get(c.id))).sort((a, b) => completedAt(a) - completedAt(b) || (a.id < b.id ? -1 : 1)).map((c) => c.id);

export function notchPattern(id: string): { shape: number; depth: number } {
  const r = rng(`notch:${id}`);
  return { shape: r.int(0, NOTCH_SHAPES - 1), depth: r.int(1, NOTCH_DEPTHS) };
}
/** The newest 24 as notches; every full dozen before them becomes one brass ring. */
export function carve(ids: readonly string[]): { rings: number; drawn: string[] } {
  return { rings: Math.floor(Math.max(0, ids.length - NOTCHES_DRAWN) / RING_EVERY), drawn: ids.slice(-NOTCHES_DRAWN) };
}

// ── the assembled page and the log ───────────────────────────────────────────────────────────────────────

/** `by` is absent on a line the two of you wrote together. */
export type Voice = { by?: MemberId; text?: string; ask?: Ask; q?: string };
export type SectionKind = 'thanks' | 'well' | 'week' | 'topic' | 'ask' | 'plan';
export type PageSection = { kind: SectionKind; nudge?: string; voices: Voice[] };

const answer = (by: MemberId, a: Answer | undefined): Voice[] => (a?.text.trim() ? [{ by, text: a.text, ...(a.q ? { q: a.q } : {}) }] : []);

/** The sections of one check that have something in them, in step order. */
export function sectionsOf(check: Check, pair: PairLike | undefined, me: MemberId, partner: MemberId | undefined): PageSection[] {
  const own = check.data.mode === 'own';
  const order = [partner, me].filter((m): m is MemberId => !!m);
  const half = (who: MemberId): HalfBody | undefined => (who === me ? pair?.mine?.body : pair?.theirs?.body);
  const side = (who: MemberId): Side | undefined => (own ? half(who) : check.data.sides?.[who]);
  const each = (read: (who: MemberId) => Voice[]): Voice[] => order.flatMap(read);
  const shared = (text: string | undefined): Voice[] => (!own && text?.trim() ? [{ text }] : []);
  const all: PageSection[] = [
    { kind: 'thanks', voices: own ? each((who) => (half(who)?.thanks ? [{ by: who, text: half(who)?.thanks?.text }] : [])) : [] },
    { kind: 'well', voices: each((who) => answer(who, side(who)?.well)) },
    { kind: 'week', voices: [...each((who) => answer(who, side(who)?.week)), ...shared(check.data.shared?.week)] },
    { kind: 'topic', voices: own ? each((who) => (half(who)?.hasTopic ? [{ by: who }] : [])) : [] },
    { kind: 'ask', voices: each((who) => {
      const ask = side(who)?.ask;
      return hasAsk(ask) ? [{ by: who, ask, ...(ask.q ? { q: ask.q } : {}) }] : [];
    }) },
    { kind: 'plan', voices: [...each((who) => (side(who)?.plan?.trim() ? [{ by: who, text: side(who)?.plan }] : [])), ...shared(check.data.shared?.plan)] },
  ];
  return all.filter((s) => s.voices.length > 0).map((s) => {
    const q = s.voices[0].q;
    if (!q || s.voices.length < 2 || s.voices.some((v) => v.q !== q)) return s;
    return { ...s, nudge: q, voices: s.voices.map(({ q: _same, ...v }) => v) };
  });
}

const IN_LOG: readonly SectionKind[] = ['well', 'week', 'ask', 'plan'];
/** What the log may show. No topic, and no sign that there was one. */
export const logSections = (sections: readonly PageSection[]): PageSection[] => sections.filter((s) => IN_LOG.includes(s.kind));

export type LogEntry =
  | { id: string; at: number; mode: Mode; half?: MemberId; preview: Voice | null; sections: PageSection[] }
  | { id: string; at: number; unreadable: true };

export function logEntries(checks: readonly Check[], pairs: Pairs, me: MemberId, partner: MemberId | undefined, now: number): LogEntry[] {
  const out: LogEntry[] = [];
  for (const check of checks) {
    const { data, id } = check;
    if (data.deletedAt) continue;
    if (!isReadable(check)) {
      out.push({ id, at: Math.max(0, ...bothAt(check), data.room?.lastAt ?? 0), unreadable: true });
      continue;
    }
    const pair = pairs.get(id);
    const sections = logSections(sectionsOf(check, pair, me, partner));
    const find = (kind: SectionKind): Voice | undefined => sections.find((s) => s.kind === kind)?.voices[0];
    const row = { id, mode: data.mode as Mode, sections, preview: find('plan') ?? find('well') ?? find('ask') ?? null };
    if (data.mode === 'room') {
      const room = data.room;
      if (!room || isActiveRoom(check, now) || (room.endedHow !== 'finished' && sections.length === 0)) continue;
      out.push({ ...row, at: room.endedAt ?? room.lastAt });
    } else if (isComplete(check, pair)) {
      out.push({ ...row, at: completedAt(check) });
    } else if (pair?.theirs?.body && partner) {
      out.push({ ...row, at: data.at?.[partner] ?? pair.theirs.sealedAt ?? 0, half: partner });
    } else if (pair?.mine?.body && pair.mine.openToPartner) {
      out.push({ ...row, at: data.at?.[me] ?? pair.mine.sealedAt, half: me });
    }
  }
  return out.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
}
