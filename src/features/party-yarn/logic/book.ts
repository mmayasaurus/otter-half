// From loose lines to a bound book, and from a book to pages for reading aloud (spec 4.8, 4.11). Pure.
import { claims, diceForTurn } from './dice';
import { resolveTitle } from './title';
import { toldAtOf } from './flow';
import type { BookDoc, BookPage, LineDoc, MemberId, MetaDoc, Pick3, TitleInfo, Yarn } from './types';

export const pad2 = (n: number): string => String(n).padStart(2, '0');
export const lineId = (matchId: string, t: number): string => `${matchId}.${pad2(t)}`;
export type LineMap = ReadonlyMap<number, LineDoc>;

export function linesByTurn(docs: readonly LineDoc[], matchId: string): LineMap {
  return new Map(docs.filter((d) => d.m === matchId).map((d) => [d.t, d]));
}

/**
 * The opener and every line that counts, in order. A line counts once its turn is taken: one for a later turn is still
 * being sent. `upTo` stops before a turn, which is how a writer sees only what came earlier.
 */
export function keptPages(yarn: Yarn, lines: LineMap, upTo = Infinity): BookPage[] {
  const { opener, dice } = yarn.config;
  const pages: BookPage[] = opener ? [{ turn: 0, by: opener.by ?? null, text: opener.text }] : [];
  for (let t = 1; t <= yarn.state.n && t < upTo; t++) {
    const line = lines.get(t);
    if (!line || line.text === null) continue;
    pages.push({ turn: t, by: line.by, text: line.text, at: yarn.state.ats[t - 1] ?? line.at, dice: diceForTurn(dice, t), claim: line.claim });
  }
  return pages;
}
/** Turns that were taken but whose line has not reached this phone. */
export const missingTurns = (yarn: Yarn, lines: LineMap): number[] => (
  Array.from({ length: yarn.state.n }, (_, i) => i + 1).filter((t) => !lines.has(t)));
export const authored = (pages: readonly BookPage[]): BookPage[] => pages.filter((p) => p.turn > 0);

export interface BuildInput {
  yarn: Yarn;
  lines: LineMap;
  meta?: MetaDoc;
  title: TitleInfo;
  fallback: string;
  now: number;
  by: MemberId;
}
export function buildBook({ yarn, lines, meta, title, fallback, now, by }: BuildInput): BookDoc {
  const { config, players } = yarn;
  const other = players[0] === config.starter ? players[1] : players[0];
  const picks = players.map((p) => meta?.picks?.[p]).filter((p): p is Pick3 => Boolean(p));
  const named = resolveTitle({ pa: title.pa, pb: title.pb, picks, fallback });
  return {
    v: 1,
    title: named.title,
    titleFrom: named.from,
    proposals: { [config.starter]: title.pa, [other]: title.pb },
    seats: [...players],
    starter: config.starter,
    length: config.length,
    vis: config.vis,
    genre: config.opener?.genre ?? 'blank',
    pages: keptPages(yarn, lines),
    twist: { text: config.twist.text, turn: config.twist.turn },
    toldAt: toldAtOf(yarn),
    boundAt: now,
    boundBy: by,
    ...(meta?.quiet ? { quiet: true as const } : {}),
    ...(config.launch ? { launch: config.launch } : {}),
  };
}

export interface Author { id: MemberId; name: string; color: string }
export interface ReadPage { text: string; by?: Author; highlights?: { word: string; by: Author }[] }
/** One page per entry. Worked-in dice are marked where their word really appears in the text. */
export function toBookPages(pages: readonly BookPage[], members: readonly Author[], labelOf: (dieId: string) => string | undefined): ReadPage[] {
  return pages.map((page) => {
    const by = members.find((m) => m.id === page.by);
    const highlights = by && page.dice
      ? page.dice.flatMap((id, i) => {
        const word = claims(page.claim, i as 0 | 1) ? labelOf(id) : undefined;
        return word && page.text.toLowerCase().includes(word) ? [{ word, by }] : [];
      })
      : [];
    return { text: page.text, ...(by ? { by } : {}), ...(highlights.length ? { highlights } : {}) };
  });
}

/** "7 books · 96 lines between you." */
export function shelfTotals(books: readonly BookDoc[]): { books: number; lines: number } {
  return { books: books.length, lines: books.reduce((sum, b) => sum + authored(b.pages).length, 0) };
}
