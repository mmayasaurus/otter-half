// The for-you stack (spec 4.1): purely derived from what the probes collected, never cached, never stored.
import { sessionLinkOf } from '../links';
import { NUMBER_WORDS, STACK } from '../strings';
import type { DeepLink, GameLike, ModuleFeed, ModuleId, SessionRef } from './types';

export type StackKind = 'reveal' | 'answer' | 'turn';
export interface StackItem {
  key: string; moduleId: ModuleId; kind: StackKind; refId: string; at: number; quiet: boolean; link: DeepLink;
}
export interface StackBubble {
  /** The module id, or 'quiet'. */
  id: string;
  moduleId: ModuleId | null;
  title: string; glyph: string;
  count: number; reveal: number; answer: number; turn: number;
  top: StackItem; newestAt: number; label: string; a11y: string;
}
export interface Stack { total: number; headline: string; bubbles: StackBubble[] }

export const QUIET_ID = 'quiet';
/** Bubbles shown before "and {n} more". */
export const VISIBLE_BUBBLES = 5;

const RANK: Record<StackKind, number> = { reveal: 0, answer: 1, turn: 2 };
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** One to twelve in words, capitalised for the start of a sentence; digits above that. */
export function countWord(n: number): string {
  const word = NUMBER_WORDS[n];
  return word ? word[0]!.toUpperCase() + word.slice(1) : String(n);
}

export function stackHeadline(total: number): string {
  if (total <= 0) return STACK.empty;
  return total === 1 ? STACK.one : STACK.many(countWord(total));
}

/** The number on a bubble: nothing for a single item, "99+" at most. */
export function badgeText(count: number): string | null {
  if (count <= 1) return null;
  return count > 99 ? STACK.badgeMax : String(count);
}

/** The first phone at the summary finishes the round for both, and that is just when the other has a reveal to watch. */
const toWatch = (s: SessionRef) => s.status !== 'archived';
const toAnswer = (s: SessionRef) => s.status !== 'finished' && s.status !== 'archived';

/** One item per session or turn, for the games that can be opened. */
export function stackItems(feeds: readonly ModuleFeed[], games: readonly GameLike[]): StackItem[] {
  const known = new Set(games.map((g) => g.id));
  const items = new Map<string, StackItem>();
  const put = (moduleId: ModuleId, kind: StackKind, refId: string, at: number, quiet: boolean, link: DeepLink) => {
    const key = `${moduleId}:${refId}`;
    const had = items.get(key);
    if (!had || RANK[kind] < RANK[had.kind]) items.set(key, { key, moduleId, kind, refId, at, quiet, link });
  };
  for (const feed of feeds) {
    if (!known.has(feed.moduleId)) continue;
    const m = feed.moduleId;
    for (const s of feed.toReveal) if (toWatch(s)) put(m, 'reveal', s.id, s.createdAt, s.quiet, sessionLinkOf(m, s.id));
    for (const s of feed.forMe) if (toAnswer(s)) put(m, 'answer', s.id, s.createdAt, s.quiet, sessionLinkOf(m, s.id));
    for (const t of feed.turns) put(m, 'turn', t.id, t.at, false, t.link);
  }
  return [...items.values()];
}

/** Inside a bubble: most ready first, then the one that has been there longest. */
export const topFirst = (a: StackItem, b: StackItem) =>
  RANK[a.kind] - RANK[b.kind] || a.at - b.at || byId(a.refId, b.refId) || byId(a.moduleId, b.moduleId);

function bubbleOf(id: string, items: StackItem[], game: GameLike | null): StackBubble {
  const sorted = [...items].sort(topFirst);
  const n = (kind: StackKind) => items.filter((i) => i.kind === kind).length;
  const [reveal, answer, turn] = [n('reveal'), n('answer'), n('turn')];
  const label = game
    ? [reveal && STACK.reveal(reveal), answer && STACK.answer(answer), turn && STACK.turn(turn)].filter(Boolean).join(' · ')
    : STACK.waiting(items.length);
  const title = game ? game.title : STACK.quietTitle;
  return {
    id, moduleId: game ? game.id : null, title, glyph: game ? game.glyph : STACK.quietGlyph,
    count: items.length, reveal, answer, turn, top: sorted[0]!, newestAt: Math.max(...items.map((i) => i.at)),
    label, a11y: STACK.a11y(title, label),
  };
}

export function buildStack(feeds: readonly ModuleFeed[], games: readonly GameLike[]): Stack {
  const items = stackItems(feeds, games);
  const gameOf = new Map(games.map((g) => [g.id, g]));
  const groups = new Map<string, StackItem[]>();
  for (const item of items) {
    const id = item.quiet ? QUIET_ID : item.moduleId;
    const group = groups.get(id);
    if (group) group.push(item);
    else groups.set(id, [item]);
  }
  const bubbles = [...groups].map(([id, group]) => bubbleOf(id, group, id === QUIET_ID ? null : gameOf.get(id)!));
  bubbles.sort((a, b) => RANK[a.top.kind] - RANK[b.top.kind] || b.newestAt - a.newestAt || byId(a.id, b.id));
  return { total: items.length, headline: stackHeadline(items.length), bubbles };
}

/** How many non-quiet items a game's card shows. */
export function moduleBadge(stack: Stack, moduleId: ModuleId): number {
  return stack.bubbles.find((b) => b.moduleId === moduleId)?.count ?? 0;
}
