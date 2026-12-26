// Ripple lifecycle, selectors, the private "landed" map, arrivals and pruning (spec 4.1–4.5). Pure.
import {
  BUNDLE_MAX, DRIFT_KEEP_MS, KIND_COOLDOWN_MS, PRESSED_KEEP_MS, PRUNE_BATCH, RIPPLE_LIFE_MS, SEEN_KEEP_MS,
  SQUEEZE_KEEP_MS,
} from './constants';
import type { MemberId, PawPrint, Ripple, Row, SeenMap, SqueezeRecord, Win } from './types';

export type RipplePhase = 'pending' | 'live' | 'drifted';

export const effectiveAt = (r: Pick<Ripple, 'at' | 'deliverAt'>): number => r.deliverAt ?? r.at;

export function phaseOf(r: Pick<Ripple, 'at' | 'deliverAt'>, now: number): RipplePhase {
  const start = effectiveAt(r);
  if (now < start) return 'pending';
  if (now < start + RIPPLE_LIFE_MS) return 'live';
  return 'drifted';
}

const isRipple = (row: Row<Ripple>): boolean =>
  Boolean(row.data) && typeof row.data.from === 'string' && typeof row.data.to === 'string' && typeof row.data.at === 'number';

const newestFirst = (a: Row<Ripple>, b: Row<Ripple>): number =>
  effectiveAt(b.data) - effectiveAt(a.data) || (a.id < b.id ? 1 : -1);

/** What the sender sees in "Out on the water": scheduled and live ripples, newest first. Drifted ones are gone. */
export function sentOnWater(ripples: Row<Ripple>[], me: MemberId, now: number): Row<Ripple>[] {
  return ripples
    .filter((r) => isRipple(r) && r.data.from === me && phaseOf(r.data, now) !== 'drifted')
    .sort((a, b) => b.data.at - a.data.at || (a.id < b.id ? 1 : -1));
}

/** Live ripples addressed to me, newest first. Scheduled ones stay hidden until their time (courtesy lock). */
export function receivedLive(ripples: Row<Ripple>[], me: MemberId, now: number): Row<Ripple>[] {
  return ripples.filter((r) => isRipple(r) && r.data.to === me && phaseOf(r.data, now) === 'live').sort(newestFirst);
}

/** Can this person open this ripple right now? Senders: until it drifts. Receivers: only while live. */
export function visibleTo(r: Ripple, me: MemberId, now: number): boolean {
  const phase = phaseOf(r, now);
  if (r.from === me) return phase !== 'drifted';
  if (r.to === me) return phase === 'live';
  return false;
}

export function canAnswer(r: Ripple, me: MemberId, now: number): boolean {
  return r.to === me && !r.answer && phaseOf(r, now) === 'live';
}

export function canTakeBack(r: Ripple, me: MemberId, now: number): boolean {
  return r.from === me && !r.answer && phaseOf(r, now) !== 'drifted';
}

/** One cooldown lane per tile: built-ins by kind, custom ripples by slot, care replies by help tag. */
export function laneOf(r: Pick<Ripple, 'kind' | 'slot' | 'care'>): string {
  if (r.kind === 'custom') return `custom:${r.slot ?? 1}`;
  if (r.kind === 'care') return `care:${r.care ?? ''}`;
  return r.kind;
}

/** True while the newest ripple I sent in this lane is younger than the cooldown. */
export function coolingDown(ripples: Row<Ripple>[], me: MemberId, lane: string, now: number): boolean {
  let newest = -Infinity;
  for (const r of ripples) {
    if (isRipple(r) && r.data.from === me && laneOf(r.data) === lane && r.data.at > newest) newest = r.data.at;
  }
  return now - newest < KIND_COOLDOWN_MS;
}

/** The ripple my one rolling notification points at: the newest I sent that made a sound. */
export function newestNoted(ripples: Row<Ripple>[], me: MemberId): string | null {
  let best: Row<Ripple> | null = null;
  for (const r of ripples) {
    if (!isRipple(r) || r.data.from !== me || r.data.quiet || r.data.deliverAt != null) continue;
    if (!best || r.data.at > best.data.at || (r.data.at === best.data.at && r.id > best.id)) best = r;
  }
  return best?.id ?? null;
}

// ── the private landed map ───────────────────────────────────────────────────────────────────────────────
export const seenKey = {
  ripple: (id: string): string => `r:${id}`,
  answer: (id: string): string => `a:${id}`,
  win: (id: string): string => `w:${id}`,
  winReply: (id: string): string => `wr:${id}`,
  winMore: (id: string): string => `wm:${id}`,
  press: (id: string): string => `p:${id}`,
  /** when I last opened a win's own screen */
  winOpened: (id: string): string => `wo:${id}`,
};

/**
 * The merge patch for `seen.<me>`: stamps the not-yet-landed `keys` with `now` (every key when `restamp`)
 * and drops keys older than SEEN_KEEP_MS in the same write (set to null). Keys in `pinned` are kept however
 * old they are. Returns null when there is nothing to write.
 */
export function seenPatch(
  current: SeenMap,
  keys: readonly string[],
  now: number,
  pinned: ReadonlySet<string> = new Set(),
  restamp = false,
): { ids: Record<string, number | null> } | null {
  const ids: Record<string, number | null> = {};
  for (const key of keys) if (restamp || current[key] == null) ids[key] = now;
  if (Object.keys(ids).length === 0) return null;
  for (const [key, at] of Object.entries(current)) {
    if (key in ids || pinned.has(key)) continue;
    if (typeof at !== 'number' || now - at >= SEEN_KEEP_MS) ids[key] = null;
  }
  return { ids };
}

/** "Opened" markers that must outlive the 14-day sweep: partner wins I looked at and have not cheered yet. */
export function pinnedSeenKeys(wins: Row<Win>[], me: MemberId): Set<string> {
  const out = new Set<string>();
  for (const w of wins) {
    if (w.data && !w.data.deletedAt && w.data.by !== me && !w.data.reply) out.add(seenKey.winOpened(w.id));
  }
  return out;
}

// ── drifted bundle ───────────────────────────────────────────────────────────────────────────────────────
/** Drifted ripples for me that never landed on my phone (an answered one did): the newest 12, newest first. */
export function driftedBundle(ripples: Row<Ripple>[], me: MemberId, now: number, seen: SeenMap): Row<Ripple>[] {
  return ripples
    .filter(
      (r) =>
        isRipple(r) &&
        r.data.to === me &&
        !r.data.answer &&
        phaseOf(r.data, now) === 'drifted' &&
        now < effectiveAt(r.data) + RIPPLE_LIFE_MS + DRIFT_KEEP_MS &&
        seen[seenKey.ripple(r.id)] == null,
    )
    .sort(newestFirst)
    .slice(0, BUNDLE_MAX);
}

// ── arrivals ─────────────────────────────────────────────────────────────────────────────────────────────
export type Arrival =
  | { type: 'ripple'; id: string; at: number; keys: string[] }
  | { type: 'bundle'; ids: string[]; at: number; keys: string[] }
  | { type: 'answer'; id: string; at: number; keys: string[] }
  | { type: 'win'; id: string; at: number; keys: string[] }
  | { type: 'win-reply'; id: string; at: number; keys: string[] }
  | { type: 'win-more'; id: string; at: number; keys: string[] }
  | { type: 'press'; id: string; at: number; keys: string[] };

export interface ArrivalState {
  me: MemberId;
  ripples: Row<Ripple>[];
  wins: Row<Win>[];
  prints: Row<PawPrint>[];
  seen: SeenMap;
}

const ARRIVAL_RANK: Record<Arrival['type'], number> = {
  ripple: 0, bundle: 1, answer: 2, win: 3, 'win-reply': 4, 'win-more': 5, press: 6,
};

/**
 * Everything that should animate in on the Pond, oldest first: unseen live ripples for me, the drifted
 * bundle, answers to my ripples, the partner's wins, replies and "rest of the story" additions, and presses
 * of my paw prints. Anything in the landed map never returns; neither does anything older than SEEN_KEEP_MS
 * (its key may have been swept).
 */
export function arrivals(state: ArrivalState, now: number): Arrival[] {
  const { me, seen } = state;
  const out: Arrival[] = [];
  const recent = (at: number): boolean => now - at < SEEN_KEEP_MS;
  const unseen = (key: string): boolean => seen[key] == null;

  for (const r of receivedLive(state.ripples, me, now)) {
    const key = seenKey.ripple(r.id);
    if (unseen(key)) out.push({ type: 'ripple', id: r.id, at: effectiveAt(r.data), keys: [key] });
  }

  const bundle = driftedBundle(state.ripples, me, now, seen);
  if (bundle.length > 0) {
    // Marking the card seen marks every drifted, never-landed ripple, including any beyond the 12 shown.
    const all = state.ripples.filter(
      (r) => isRipple(r) && r.data.to === me && phaseOf(r.data, now) === 'drifted' && unseen(seenKey.ripple(r.id)),
    );
    out.push({
      type: 'bundle',
      ids: bundle.map((r) => r.id),
      at: effectiveAt(bundle[0].data) + RIPPLE_LIFE_MS,
      keys: all.map((r) => seenKey.ripple(r.id)),
    });
  }

  for (const r of state.ripples) {
    if (!isRipple(r) || r.data.from !== me || !r.data.answer) continue;
    const key = seenKey.answer(r.id);
    if (unseen(key) && recent(r.data.answer.at)) out.push({ type: 'answer', id: r.id, at: r.data.answer.at, keys: [key] });
  }

  for (const w of state.wins) {
    const win = w.data;
    if (!win || win.deletedAt) continue;
    if (win.by !== me) {
      const key = seenKey.win(w.id);
      if (unseen(key) && recent(win.at)) out.push({ type: 'win', id: w.id, at: win.at, keys: [key] });
      const moreKey = seenKey.winMore(w.id);
      if (win.more && unseen(moreKey) && recent(win.more.at)) {
        out.push({ type: 'win-more', id: w.id, at: win.more.at, keys: [moreKey] });
      }
    } else if (win.reply) {
      const key = seenKey.winReply(w.id);
      if (unseen(key) && recent(win.reply.at)) out.push({ type: 'win-reply', id: w.id, at: win.reply.at, keys: [key] });
    }
  }

  for (const p of state.prints) {
    const print = p.data;
    if (!print || print.from !== me || print.pressedAt == null) continue;
    const key = seenKey.press(p.id);
    if (unseen(key) && recent(print.pressedAt)) out.push({ type: 'press', id: p.id, at: print.pressedAt, keys: [key] });
  }

  return out.sort((a, b) => a.at - b.at || ARRIVAL_RANK[a.type] - ARRIVAL_RANK[b.type]);
}

// ── "For you" ────────────────────────────────────────────────────────────────────────────────────────────
export type ForYouRow =
  | { type: 'print'; id: string; key: null }
  | { type: 'ripple'; id: string; key: string; answered: boolean }
  | { type: 'win'; id: string; key: string; what: 'new' | 'reply' | 'more' };

/**
 * The standing rows of "For you", in display order: paw prints for me, live ripples I have not answered,
 * wins to open and replies to read, then answered live ripples. (The drifted bundle and the one-time notes
 * are session cards the Pond adds itself.) Each row carries the landed key that gates its entrance; paw
 * prints have none and are simply there.
 */
export function forYouRows(state: ArrivalState, now: number): ForYouRow[] {
  const { me, seen } = state;
  const rows: ForYouRow[] = [];

  const prints = state.prints
    .filter((p) => p.data && p.data.to === me && p.data.pressedAt == null)
    .sort((a, b) => b.data.leftAt - a.data.leftAt);
  for (const p of prints) rows.push({ type: 'print', id: p.id, key: null });

  const live = receivedLive(state.ripples, me, now);
  for (const r of live) if (!r.data.answer) rows.push({ type: 'ripple', id: r.id, key: seenKey.ripple(r.id), answered: false });

  const wins: { id: string; at: number; what: 'new' | 'reply' | 'more'; key: string }[] = [];
  for (const w of state.wins) {
    const win = w.data;
    if (!win || win.deletedAt) continue;
    const opened = seen[seenKey.winOpened(w.id)] ?? 0;
    if (win.by !== me) {
      if (!win.reply && !opened) wins.push({ id: w.id, at: win.at, what: 'new', key: seenKey.win(w.id) });
      else if (win.more && win.more.at > opened && now - win.more.at < SEEN_KEEP_MS) {
        wins.push({ id: w.id, at: win.more.at, what: 'more', key: seenKey.winMore(w.id) });
      }
    } else if (win.reply && win.reply.at > opened && now - win.reply.at < SEEN_KEEP_MS) {
      wins.push({ id: w.id, at: win.reply.at, what: 'reply', key: seenKey.winReply(w.id) });
    }
  }
  wins.sort((a, b) => b.at - a.at);
  for (const w of wins) rows.push({ type: 'win', id: w.id, key: w.key, what: w.what });

  for (const r of live) if (r.data.answer) rows.push({ type: 'ripple', id: r.id, key: seenKey.ripple(r.id), answered: true });
  return rows;
}

// ── prune ────────────────────────────────────────────────────────────────────────────────────────────────
export interface PruneList {
  ripples: string[];
  /** photo blobs to remove: pruned Look ripples whose photo nobody kept */
  blobs: string[];
  squeezes: string[];
  prints: string[];
}

/** What a prune pass deletes (at most PRUNE_BATCH documents), oldest first. Either phone may run it. */
export function pruneList(
  input: { ripples: Row<Ripple>[]; squeezes: Row<SqueezeRecord>[]; prints: Row<PawPrint>[] },
  now: number,
): PruneList {
  const out: PruneList = { ripples: [], blobs: [], squeezes: [], prints: [] };
  let room = PRUNE_BATCH;

  const oldRipples = input.ripples
    .filter((r) => isRipple(r) && now >= effectiveAt(r.data) + RIPPLE_LIFE_MS + DRIFT_KEEP_MS)
    .sort((a, b) => effectiveAt(a.data) - effectiveAt(b.data));
  for (const r of oldRipples) {
    if (room <= 0) break;
    out.ripples.push(r.id);
    if (r.data.photo?.id && r.data.kept !== true) out.blobs.push(r.data.photo.id);
    room--;
  }

  for (const s of input.squeezes) {
    if (room <= 0) break;
    if (s.data && typeof s.data.linkAt === 'number' && now >= s.data.linkAt + SQUEEZE_KEEP_MS) {
      out.squeezes.push(s.id);
      room--;
    }
  }

  for (const p of input.prints) {
    if (room <= 0) break;
    if (p.data && p.data.pressedAt != null && now >= p.data.pressedAt + PRESSED_KEEP_MS) {
      out.prints.push(p.id);
      room--;
    }
  }
  return out;
}

/** Inbox items of this feature that point at a ripple which no longer exists or has drifted. */
export function staleRippleLinks(
  items: { key?: string | null; link?: string | null }[],
  ripples: Row<Ripple>[],
  now: number,
): string[] {
  const alive = new Set(ripples.filter((r) => isRipple(r) && phaseOf(r.data, now) !== 'drifted').map((r) => r.id));
  const keys: string[] = [];
  for (const item of items) {
    const m = item.link ? /\/ripple\/([^/?#]+)/.exec(item.link) : null;
    if (m && item.key && !alive.has(decodeURIComponent(m[1]))) keys.push(item.key);
  }
  return keys;
}
