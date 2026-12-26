// Every word of Crazy Eights. No logic beyond filling in names and counts, and nothing imported from the rules at run time.
import { cardName, rankOf, suitOf } from '@/kits/table-cards-kit';
import type { CardId, Suit } from '@/kits/table-cards-kit';
import type { RulePreset, RuleSpec, Seat } from '@/kits/table-core-kit';
import type { CrazyEvent, CrazyRules } from './rules';

// ---- words -------------------------------------------------------------------------------------------------------

export const SUIT_NAME: Record<Suit, string> = { spades: 'Spades', hearts: 'Hearts', diamonds: 'Diamonds', clubs: 'Clubs' };
const singular = (suit: Suit): string => suit.slice(0, -1);
/** "seven" from "seven of hearts". */
export const rankWord = (card: CardId): string => cardName(card).split(' ')[0]!;
/** The computer player is "The Tide" at the start of a sentence and "the Tide" inside one. */
export const inside = (name: string): string => (name === 'The Tide' ? 'the Tide' : name);
const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
export const cardsText = (n: number): string => count(n, 'card');
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four'];

// ---- choosing a game ---------------------------------------------------------------------------------------------

export const PRESETS: Record<'classic' | 'quick', Pick<RulePreset<CrazyRules>, 'title' | 'blurb'>> = {
  classic: { title: 'Classic to 100', blurb: 'Seven hands or so. Lovely side by side, a slow burn by turns.' },
  quick: { title: 'Single hand', blurb: 'One hand, winner takes it. The one for busy days.' },
};

export const LENGTH_CHOICE: RuleSpec<CrazyRules> = {
  key: 'length', kind: 'choice', label: 'How long?', help: 'Hands until somebody gets there, or just the one.', default: '100',
  options: [{ value: 'single', label: 'One hand' }, { value: '50', label: 'To 50' }, { value: '100', label: 'To 100' }],
};

export type DemoId = 'match' | 'eights' | 'drawing' | 'scoring';

export const PAGES: { title: string; body: string; demo?: DemoId }[] = [
  {
    title: 'Match the card', demo: 'match',
    body:
      'You each start with **seven cards**. On your turn, play one that matches the top of the pile:\n' +
      '• the same **suit**, or\n• the same **number or picture**.\n\nThe first to empty their hand wins the hand.',
  },
  {
    title: 'Eights are wild', demo: 'eights',
    body:
      'An **eight** goes on anything. Lay it down and name the suit that comes next. The badge beside the pile shows it. ' +
      'Until someone follows, only that suit or another eight will do.',
  },
  {
    title: 'Drawing', demo: 'drawing',
    body:
      'Nothing fits, or saving something? Draw, **up to three cards** a turn, and play as soon as you like. After three, play or pass. ' +
      "Once you have seen a card it is yours, so a draw can't be taken back.",
  },
  {
    title: 'When the stock runs out',
    body:
      'The pile is shuffled into a new stock and the top card stays. This happens at most **twice** a hand. After that nobody draws. ' +
      'If you both pass in a row with nothing to draw, the hand stops and you count your cards.',
  },
  {
    title: 'How scoring works', demo: 'scoring',
    body:
      'Whoever goes out scores what the other still holds:\n• eight **50**\n• ten, jack, queen, king **10**\n• ace **1**\n' +
      '• the rest, their number\n\nIf a hand is counted, the lower total wins the difference.',
  },
  {
    title: 'The next hand',
    body:
      "Whoever didn't win the hand deals the next one and plays first. Reach the target and the game is yours. " +
      'After **twelve hands** the higher score wins, target or not. Going out on an eight is perfectly fine.',
  },
];

// ---- the line under the pile -------------------------------------------------------------------------------------

export const TABLE_LINE = {
  follow: (suit: Suit, top: CardId) => `Follow ${suit}, or play any ${rankWord(top)}.`,
  named: (name: string, suit: Suit) => `${name} named ${suit}. ${SUIT_NAME[suit]} or an eight.`,
  youNamed: (suit: Suit) => `You named ${suit}.`,
  stillYours: (suit: Suit) => `You named ${suit}. ${SUIT_NAME[suit]} or an eight.`,
  draw: 'Nothing fits. Draw a card.',
  playOrPass: 'Play it, or pass.',
  playOnly: 'No cards left to draw. Play what you have.',
  pass: 'Nothing fits and nothing left to draw. Over to them.',
  passAfterDraws: 'Three draws and no match. Pass it over.',
  waiting: (name: string, suit: Suit) => `${name} is following ${suit}.`,
} as const;

// ---- why not -----------------------------------------------------------------------------------------------------

export const WHY = {
  noFit: (card: CardId, suit: Suit, top: CardId) => `That's a ${singular(suitOf(card))}. We're on ${suit}, or any ${rankWord(top)}.`,
  asked: (who: string, suit: Suit) => `${who} asked for ${suit}. A ${singular(suit)} or an eight will do.`,
  askedByNobody: (suit: Suit) => `The eight asks for ${suit}. A ${singular(suit)} or an eight will do.`,
  nameSuit: 'Lovely. Which suit should come next?',
  threeDrawn: "That's three cards this turn. Play one or pass.",
  dry: 'The stock has run dry for this hand.',
  canDraw: 'You can still draw a card.',
  mustPlay: 'One of your cards fits, so that one has to go.',
  other: "That one's not on just now.",
} as const;

// ---- what happened -----------------------------------------------------------------------------------------------

export function describeEvent(e: CrazyEvent, names: [string, string]): string {
  const who = 'seat' in e && e.seat !== undefined ? names[e.seat as Seat] : '';
  switch (e.t) {
    case 'play':
      return `${who} plays the ${cardName(e.card)}${e.suit ? ` and names ${e.suit}` : ''}.`;
    case 'last':
      return `${who} is down to one card.`;
    case 'reshuffle':
      return 'The pile is shuffled into a fresh stock.';
    case 'draw':
      return e.secret ? `${who} draws the ${cardName(e.secret.card)}.` : `${who} draws a card.`;
    case 'pass':
      return e.dry ? `Nothing to draw, so ${inside(who)} passes.` : `${who} passes.`;
    case 'hand': {
      if (e.winner === null) return "Neither of you can move, and it's a tie. No points this time.";
      const winner = names[e.winner];
      return e.why === 'out'
        ? `${winner} goes out and takes ${count(e.points, 'point')}.`
        : `Neither of you can move. ${winner}'s hand is lighter by ${e.points}.`;
    }
    case 'deal': {
      const buried =
        e.buried === 0 ? '' : e.buried === 1 ? ' An eight came up first and went back into the stock.'
          : ` ${NUMBER[e.buried]} eights came up first and went back into the stock.`;
      return `Hand ${e.hand}. ${names[e.starter]} starts on the ${cardName(e.start)}.${buried}`;
    }
  }
}

// ---- learner lines, luck, feats ----------------------------------------------------------------------------------

export const COACH = {
  raised: 'Raised cards are the ones that fit.',
  keepEight: 'Saving an eight often pays off later.',
  nameMost: 'Naming the suit you hold most of is a good habit.',
  costly: "Tens and pictures cost the most if you're caught with them.",
} as const;

export const LUCK = {
  fair: 'The eights shared themselves out fairly.',
  favourite: 'The eights had a favourite tonight.',
  hardly: 'Hardly an eight in sight.',
  elbows: (name: string) => `${name}'s otter was up to its elbows in the stock.`,
  elbowsTide: 'The Tide was up to its elbows in the stock.',
  ordinary: 'A thoroughly ordinary shuffle.',
  drawn: 'Cards drawn',
  eights: 'Eights received',
  usual: 'Eights to expect',
} as const;

export const FEAT = {
  eightOut: 'went out on an eight',
  bigCatch: (points: number) => `caught ${points} points in one hand`,
  twiceRound: 'went twice through the stock',
  cleanHand: 'went out without drawing a card',
} as const;

export const SCORE = { hand: (n: number) => `Hand ${n}`, leftOver: 'Cards left over', none: '–' } as const;

// ---- the table ---------------------------------------------------------------------------------------------------

export const TEXT = {
  play: 'Play',
  stock: 'Stock',
  pile: 'Pile',
  draw: (left: number) => (left >= 3 ? 'Draw · 3 left' : `Draw · ${left} left`),
  shuffleAndDraw: 'Shuffle and draw',
  noMore: 'No more cards',
  pass: 'Pass',
  stockLabel: (stock: number, left: number) => `Draw a card. ${stock} in the stock, ${count(left, 'draw')} left this turn.`,
  shuffleLabel: (left: number) => `Shuffle the pile and draw a card. ${count(left, 'draw')} left this turn.`,
  lastCardTag: 'Last card',
  lastCard: 'Last card. Press Play to lay it down.',
  pressPlay: 'Press Play to lay it down.',
  threeDraws: (name: string) => `Three draws and no match. Over to ${inside(name)}.`,
  badge: (suit: Suit, by: string | null) => (by === null ? SUIT_NAME[suit] : by === 'you' ? 'named by you' : `named by ${inside(by)}`),
  badgeLabel: (suit: Suit, by: string | null) => `Suit to follow: ${suit}${by === null ? '' : `, named by ${inside(by)}`}.`,
  picker: 'Name the next suit',
  suitButton: (suit: Suit, held: number) => `Name ${suit}. You hold ${held}.`,
  hintPlay: (card: string, suit: Suit | undefined): string => `The Tide would play the ${card}${suit ? ` and name ${inside(suit)}` : ''}.`,
  hintDraw: 'The Tide would draw.',
  hintPass: 'The Tide would pass.',
  sortSuits: 'Sort: suits',
  sortRanks: 'Sort: ranks',
} as const;

export const BETWEEN = {
  takes: (name: string, hand: number) => `${name} takes hand ${hand}`,
  tie: (hand: number) => `Hand ${hand} was a tie`,
  held: (name: string) => `${name} still held`,
  points: (n: number) => count(n, 'point'),
  difference: (n: number) => `Lighter by ${n}`,
  noPoints: 'No points this time',
  deal: 'Deal the next hand',
  waiting: (name: string) => `${name} deals the next hand.`,
  goal: (n: number) => `First to ${n}`,
} as const;

export const DEMO: Record<DemoId, string> = {
  match: 'The pile shows the seven of hearts. From your hand, the seven of clubs and the two of hearts fit; the king of spades does not.',
  eights: 'The eight of clubs goes on the five of hearts, and the badge turns to diamonds.',
  drawing: 'The pile shows the five of spades. The first card drawn does not fit; the second, the five of hearts, does and is played.',
  scoring: 'An eight counts 50, a king 10 and a three 3: 63 points.',
};
