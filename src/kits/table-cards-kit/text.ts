// Names, notation and every word the kit shows or speaks.
import { JOKER_A, JOKER_B, cardId, isStandard, rankOf, suitOf } from './model';
import { HIDDEN, type CardId, type Suit } from './types';

const RANK_LABELS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_WORDS = ['ace', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king'];
const RANK_CODES = 'A23456789TJQK';
const SUIT_GLYPHS: Record<Suit, string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
const SUIT_CODES: Record<string, Suit> = {
  S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs', '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs',
};

function unknownCard(c: CardId): never {
  throw new RangeError(`not a card id: ${c}`);
}

/** 'A' '2' .. '10' 'J' 'Q' 'K' */
export function rankLabel(rank: number): string {
  const label = RANK_LABELS[rank - 1];
  if (label === undefined) throw new RangeError(`rank must be 1..13, got ${rank}`);
  return label;
}

/** "seven of hearts", "sun joker", "face-down card" */
export function cardName(c: CardId): string {
  if (isStandard(c)) return `${RANK_WORDS[rankOf(c) - 1]} of ${suitOf(c)}`;
  if (c === HIDDEN) return 'face-down card';
  if (c === JOKER_A) return 'sun joker';
  if (c === JOKER_B) return 'moon joker';
  return unknownCard(c);
}

/** "7♥", "10♠", "★", "☆", "▮" */
export function cardShort(c: CardId): string {
  if (isStandard(c)) return rankLabel(rankOf(c)) + SUIT_GLYPHS[suitOf(c)];
  if (c === HIDDEN) return '▮';
  if (c === JOKER_A) return '★';
  if (c === JOKER_B) return '☆';
  return unknownCard(c);
}

/** "7H", "TS", "AD", "X1", "X2", "??" */
export function cardCode(c: CardId): string {
  if (isStandard(c)) return RANK_CODES[rankOf(c) - 1]! + suitOf(c)[0]!.toUpperCase();
  if (c === HIDDEN) return '??';
  if (c === JOKER_A) return 'X1';
  if (c === JOKER_B) return 'X2';
  return unknownCard(c);
}

/** Reads "7S 7H 10d A♠, KC". Throws SyntaxError naming the first token it cannot read. */
export function parseCards(text: string): CardId[] {
  return text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((token) => {
      const t = token.toUpperCase();
      if (t === 'X1') return JOKER_A;
      if (t === 'X2') return JOKER_B;
      if (t === '??') return HIDDEN;
      // Some phones append an emoji variation selector to a suit glyph.
      const m = /^(10|[A2-9TJQK])([SHDC♠♥♦♣])\uFE0F?$/.exec(t);
      if (!m) throw new SyntaxError(`cannot read the card "${token}"`);
      const rank = m[1] === '10' ? 10 : RANK_CODES.indexOf(m[1]!) + 1;
      return cardId(SUIT_CODES[m[2]!]!, rank);
    });
}

/** The inverse of parseCards: codes separated by single spaces. */
export function formatCards(cards: CardId[]): string {
  return cards.map(cardCode).join(' ');
}

/** The names of several cards as one spoken list. */
export function cardList(cards: readonly CardId[]): string {
  return cards.map(cardName).join(', ');
}

export function countCards(n: number): string {
  return n === 1 ? '1 card' : `${n} cards`;
}

/** Every UI string in the kit. */
export const TEXT = {
  hand: 'Your hand',
  handName: (label: string, n: number) => `${label}, ${countCards(n)}`,
  noCards: 'No cards',
  lifted: ', lifted',
  notPlayable: ', not playable right now',
  justDrawn: 'just drawn',
  paired: 'paired',
  sortSuits: 'Sort: suits',
  sortRanks: 'Sort: ranks',
  moveLeft: 'Move card left',
  moveRight: 'Move card right',
  scrollHint: 'Big hand. Slide it sideways to see the rest.',
  partnerHand: "Your partner's hand",
  handOf: (name: string) => `${name}'s hand`,
  opponentHidden: (label: string, n: number) => `${label}: ${countCards(n)}, face down`,
  opponentShown: (label: string, cards: readonly CardId[]) => `${label}: ${cardList(cards)}`,
  opponentEmpty: (label: string) => `${label}: no cards`,
  thinking: 'thinking it over',
  pileName: (label: string, n: number, top: CardId | undefined, action: string | undefined) =>
    `${label}, ${n === 0 ? 'empty' : countCards(n)}` +
    (n > 0 && top !== undefined && top !== HIDDEN ? `, top card ${cardName(top)}` : '') +
    (action ? `. ${action}.` : ''),
  melds: 'Melds',
  meldName: (kind: 'set' | 'run' | null, cards: readonly CardId[]) =>
    `${kind === 'set' ? 'Set' : kind === 'run' ? 'Run' : 'Group'}: ${cardList(cards)}`,
  looseName: (label: string, cards: readonly CardId[]) => `${label}: ${cardList(cards)}`,
  grid: 'Cards on the table',
  cell: (row: number, col: number, c: CardId) => `row ${row}, column ${col}: ${cardName(c)}`,
} as const;

export const BACK_TEXT = [
  { id: 'kelp-weave', name: 'Kelp Weave', blurb: 'the house deck' },
  { id: 'scallop', name: 'Scallop Row', blurb: 'sandy and bright' },
  { id: 'night-swell', name: 'Night Swell', blurb: 'for late games' },
] as const;
