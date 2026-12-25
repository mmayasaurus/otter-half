// The catalog of all table games (spec 6.1): authored once, read by the shell and the hub. Pure data.
import type { CatalogEntry, ModuleId, PresetKind, TableCaps, TableMode } from './types';

/** What this build of the kit can do; screens hide the rest. */
export const TABLE_CAPS: Readonly<TableCaps> = Object.freeze({
  partner: true,
  solo: true,
  team: false,
  tabletop: false,
  notes: true,
  reactions: true,
  headStart: true,
  ghost: true,
  oops: true,
  series: false,
  verify: true,
});

type Row = Omit<CatalogEntry, 'id' | 'modes' | 'presets'> & {
  id: string;
  /** P partner, S solo, T team, 1 one phone. */
  modes: string;
  quick?: string;
  twists?: [string, string][];
};

const MODE: Record<string, TableMode> = { P: 'partner', S: 'solo', T: 'team', '1': 'tabletop' };

function entry({ id, modes, quick, twists = [], ...rest }: Row): CatalogEntry {
  const presets: { id: string; title: string; kind: PresetKind }[] = [{ id: 'classic', title: 'Classic', kind: 'classic' }];
  if (quick) presets.push({ id: 'quick', title: quick, kind: 'quick' });
  for (const [twist, title] of twists) presets.push({ id: twist, title, kind: 'twist' });
  return { id: `table-${id}`, ...rest, modes: modes.split(' ').map((m) => MODE[m]!), presets };
}

const ROWS: Row[] = [
  {
    id: 'four-in-a-row', title: 'Four in a Row', family: 'board', flavour: 'skill', minutes: [3, 8], asyncFit: 'A',
    weight: 1, minCommitsEach: 4, modes: 'P S T 1', hidden: false,
    blurb: 'Drop sea-glass discs into a driftwood rack; four in a line wins.',
    twists: [['pop-out', 'Pop Out'], ['five-wide', 'Five in a Row']],
  },
  {
    id: 'reversi', title: 'Reversi', family: 'board', flavour: 'skill', minutes: [10, 20], asyncFit: 'A',
    weight: 2, minCommitsEach: 8, modes: 'P S T 1', hidden: false,
    blurb: 'Bracket and flip two-sided pebbles; the whole board can turn on the last move.',
    quick: 'Small board', twists: [['open-centre', 'Open centre']],
  },
  {
    id: 'mancala', title: 'Mancala', family: 'board', flavour: 'skill', minutes: [5, 10], asyncFit: 'A',
    weight: 1, minCommitsEach: 5, modes: 'P S T 1', hidden: false,
    blurb: 'Sow pebbles around the pits, chain extra turns, capture across the board.',
    quick: 'Three seeds',
    twists: [['six-seeds', 'Six seeds'], ['empty-capture', 'Empty capture'], ['swap-first', 'Swap after the first move']],
  },
  {
    id: 'dots-boxes', title: 'Dots and Boxes', family: 'board', flavour: 'skill', minutes: [5, 10], asyncFit: 'A',
    weight: 1, minCommitsEach: 8, modes: 'P S T 1', hidden: false,
    blurb: 'Draw one line at a time; close a tide pool to claim it and go again.',
    quick: 'Small pool', twists: [['border', 'Border drawn'], ['big', 'Big pool']],
  },
  {
    id: 'checkers', title: 'Checkers', family: 'board', flavour: 'skill', minutes: [10, 20], asyncFit: 'A',
    weight: 2, minCommitsEach: 8, modes: 'P S T 1', hidden: false,
    blurb: 'Forced jumps, multi-jump chains and crowned kings, explained as you play.',
    twists: [['relaxed', 'Relaxed jumps'], ['giveaway', 'Giveaway']],
  },
  {
    id: 'chess', title: 'Chess', family: 'board', flavour: 'skill', minutes: [20, 60], asyncFit: 'A',
    weight: 3, minCommitsEach: 8, modes: 'P S T 1', hidden: false,
    blurb: 'Correspondence chess with postcards, a gentle bot, piece-odds head starts and Us vs the Tide.',
  },
  {
    id: 'sea-battle', title: 'Sea Battle', family: 'board', flavour: 'mix', minutes: [10, 15], asyncFit: 'A',
    weight: 2, minCommitsEach: 4, modes: 'P S 1', hidden: true,
    blurb: 'Hide a small fleet on a tide chart and trade volleys of three shots per visit.',
    twists: [['single-shots', 'Big chart, single shots'], ['salvo', 'Salvo'], ['no-touching', 'No touching']],
  },
  {
    id: 'code-breaker', title: 'Code Breaker', family: 'board', flavour: 'skill', minutes: [5, 10], asyncFit: 'A',
    weight: 1, minCommitsEach: 1, modes: 'P S 1', hidden: true,
    blurb: 'Set a secret code for your partner; they crack it in one sitting, then set one for you.',
    quick: 'Single round', twists: [['easy', 'No repeats'], ['hard', 'Five of eight']],
  },
  {
    id: 'yacht', title: 'Yacht Dice', family: 'dice', flavour: 'mix', minutes: [8, 12], asyncFit: 'A',
    weight: 2, minCommitsEach: 13, modes: 'P S 1', hidden: false,
    blurb: 'Thirteen turns of five dice; duel at your own pace, or share one card as a duet.',
    quick: 'Lower deck', twists: [['duet', 'Duet']],
  },
  {
    id: 'ten-thousand', title: 'Ten Thousand', family: 'dice', flavour: 'luck', minutes: [10, 15], asyncFit: 'A',
    weight: 2, minCommitsEach: 4, modes: 'P S 1', hidden: false,
    blurb: 'Push-your-luck dice: bank it or roll again and risk the lot.',
    quick: 'To 2,500', twists: [['long', 'To 10,000']],
  },
  {
    id: 'gin-rummy', title: 'Gin Rummy', family: 'hands', flavour: 'mix', minutes: [15, 30], asyncFit: 'B',
    weight: 3, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: 'The classic two-hand rummy: draw, discard, knock, with auto-arranged melds and itemised scoring.',
    quick: 'To 50', twists: [['oklahoma', 'Oklahoma'], ['straight', 'Straight gin']],
  },
  {
    id: 'golf', title: 'Golf', family: 'hands', flavour: 'mix', minutes: [8, 25], asyncFit: 'A',
    weight: 2, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: 'Six face-down cards, swap toward the lowest score, pairs in a column cancel.',
    quick: 'Single hole', twists: [['full-nine', 'Full nine'], ['jokers', 'Jokers']],
  },
  {
    id: 'backgammon', title: 'Backgammon', family: 'board', flavour: 'mix', minutes: [10, 25], asyncFit: 'B',
    weight: 3, minCommitsEach: 8, modes: 'P S 1', hidden: false,
    blurb: 'The full race-and-hit game with honest dice and a luck report.',
    quick: 'Hyper',
  },
  {
    id: 'cribbage', title: 'Cribbage', family: 'hands', flavour: 'mix', minutes: [15, 30], asyncFit: 'C',
    weight: 3, minCommitsEach: 10, modes: 'P S 1', hidden: true,
    blurb: 'Fifteen-two and a peg track; counted for you with every point explained, or count it yourself.',
    quick: 'To 61', twists: [['count-it', 'Count it yourself']],
  },
  {
    id: 'crazy-eights', title: 'Crazy Eights', family: 'hands', flavour: 'luck', minutes: [5, 20], asyncFit: 'B',
    weight: 2, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: 'Match suit or rank, eights are wild, optional action-card house rules.',
    quick: 'Single hand', twists: [['action', 'Action cards']],
  },
  {
    id: 'dominoes', title: 'Dominoes', family: 'hands', flavour: 'mix', minutes: [15, 25], asyncFit: 'B',
    weight: 2, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: 'Draw and Block games with a chain that snakes neatly around a phone screen.',
    quick: 'To 50', twists: [['block', 'Block game']],
  },
  {
    id: 'liars-dice', title: "Liar's Dice", family: 'dice', flavour: 'bluff', minutes: [5, 10], asyncFit: 'B',
    weight: 2, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: 'Five hidden dice each, rising bids, and one question: do you believe them?',
    quick: 'Three dice each', twists: [['spot-on', 'Spot-on calls'], ['no-wilds', 'No wilds']],
  },
  {
    id: 'gomoku', title: 'Gomoku', family: 'board', flavour: 'skill', minutes: [5, 15], asyncFit: 'A',
    weight: 1, minCommitsEach: 6, modes: 'P S T 1', hidden: false,
    blurb: 'Five in a row on a 13×13 grid, with a loupe for small cells and a swap rule for fairness.',
    quick: 'Small grid', twists: [['exactly-five', 'Exactly five']],
  },
  {
    id: 'ultimate-ttt', title: 'Ultimate Tic-Tac-Toe', family: 'board', flavour: 'skill', minutes: [5, 10], asyncFit: 'A',
    weight: 1, minCommitsEach: 8, modes: 'P S T 1', hidden: false,
    blurb: 'Nine small boards in one; your move chooses where your partner must play.',
    twists: [['most-boards', 'Most boards breaks a tie']],
  },
  {
    id: 'morris', title: "Nine Men's Morris", family: 'board', flavour: 'skill', minutes: [10, 20], asyncFit: 'A',
    weight: 2, minCommitsEach: 10, modes: 'P S T 1', hidden: false,
    blurb: 'Place, slide and fly; every mill removes one of theirs.',
    quick: 'Six men', twists: [['no-flying', 'No flying']],
  },
  {
    id: 'shut-the-box', title: 'Shut the Box', family: 'dice', flavour: 'luck', minutes: [3, 6], asyncFit: 'A',
    weight: 1, minCommitsEach: 3, modes: 'P S 1', hidden: false,
    blurb: 'Roll and flip tiles down; duel over five rounds or try to shut it together.',
    quick: 'Best of three', twists: [['long-box', 'Long box'], ['duet', 'Duet']],
  },
  {
    id: 'deciders', title: 'The Decider', family: 'dice', flavour: 'luck', minutes: [1, 3], asyncFit: 'A',
    weight: 1, minCommitsEach: 1, modes: 'P S 1', hidden: true,
    blurb: 'One-minute luck duels (Pig, one-pass War) for settling who cooks.',
    twists: [['war', 'One-pass War'], ['pig-100', 'Pig to 100'], ['two-dice', 'Two-dice Pig']],
  },
  {
    id: 'go', title: 'Go 9×9', family: 'board', flavour: 'skill', minutes: [10, 20], asyncFit: 'A',
    weight: 3, minCommitsEach: 10, modes: 'P S T 1', hidden: false,
    blurb: 'Small-board Go with area scoring, plus First Catch, a capture game that teaches it.',
    quick: 'First Catch', twists: [['first-three', 'First to three captures']],
  },
  {
    id: 'hex', title: 'Hex', family: 'board', flavour: 'skill', minutes: [5, 15], asyncFit: 'A',
    weight: 1, minCommitsEach: 6, modes: 'P S T 1', hidden: false,
    blurb: 'Connect your two shores across a field of hexagons; there are no draws.',
    quick: 'Small field', twists: [['big', 'Big field']],
  },
  {
    id: 'race', title: 'Lagoon Lap', family: 'board', flavour: 'luck', minutes: [10, 20], asyncFit: 'B',
    weight: 2, minCommitsEach: 8, modes: 'P S 1', hidden: false,
    blurb: 'A cross-and-circle race: roll, launch, bump your partner home, with no-choice turns played for you.',
    twists: [['four-tokens', 'Four tokens, long lap']],
  },
  {
    id: 'go-fish', title: 'Go Fish', family: 'hands', flavour: 'luck', minutes: [5, 10], asyncFit: 'B',
    weight: 1, minCommitsEach: 4, modes: 'P S 1', hidden: true,
    blurb: 'Ask for a rank, collect pairs, remember what they asked for.',
    twists: [['books', 'Books of four']],
  },
  {
    id: 'speed', title: 'Speed', family: 'hands', flavour: 'reflex', minutes: [1, 3], asyncFit: 'live',
    weight: 1, minCommitsEach: 0, modes: 'P S', hidden: true,
    blurb: 'A real-time card race for when you are both here; no turns, just fast thumbs.',
    twists: [['same-rank', 'Same rank also plays']],
  },
  {
    id: 'rummy', title: 'Rummy', family: 'hands', flavour: 'mix', minutes: [10, 20], asyncFit: 'B',
    weight: 2, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: "Basic rummy: meld on the table, lay off on each other's melds, go out first.",
    quick: 'Seven cards', twists: [['rummy-doubles', 'Going rummy doubles']],
  },
];

/** All 28 table games, in shelf order. */
export const TABLE_CATALOG: readonly CatalogEntry[] = ROWS.map(entry);

const BY_ID: ReadonlyMap<string, CatalogEntry> = new Map(TABLE_CATALOG.map((e) => [e.id, e]));

/** The catalog row of a game. Throws for an unknown id. */
export function catalogEntry(id: ModuleId): CatalogEntry {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`"${id}" is not in the table catalog`);
  return found;
}

/** The modes a game offers in this build. */
export function availableModes(id: ModuleId): TableMode[] {
  return catalogEntry(id).modes.filter((mode) => TABLE_CAPS[mode]);
}
