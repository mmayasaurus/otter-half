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

interface PresetRow {
  id: string;
  title: string;
  kind: PresetKind;
  /** The preset's line from its game's spec, for the hub's twist card. */
  blurb?: string;
  /** Pay and commit floor when they differ from the row's (spec 4.18). */
  weight?: 1 | 2 | 3;
  floor?: number;
  /** Designed but not shipped by its game yet: kept here, left out of `entry.presets`. The game's owner asks for the mark to go. */
  later?: true;
}

type Row = Omit<CatalogEntry, 'id' | 'modes' | 'presets'> & {
  id: string;
  /** P partner, S solo, T team, 1 one phone. */
  modes: string;
  /** Title of the first preset. */
  classic?: string;
  /** Everything after the classic preset, in shelf order. */
  more?: PresetRow[];
};

const MODE: Record<string, TableMode> = { P: 'partner', S: 'solo', T: 'team', '1': 'tabletop' };

const quick = (title: string, rest: Partial<PresetRow> = {}): PresetRow => ({ id: 'quick', title, kind: 'quick', ...rest });
const twist = (id: string, title: string, rest: Partial<PresetRow> = {}): PresetRow => ({ id, title, kind: 'twist', ...rest });
const later = { later: true } as const;

function entry({ id, modes, classic = 'Classic', more = [], ...rest }: Row): CatalogEntry {
  const shipped = more.filter((p) => !p.later).map(({ later: _later, floor, ...p }) => ({ ...p, ...(floor === undefined ? {} : { minCommitsEach: floor }) }));
  return {
    id: `table-${id}`, ...rest, modes: modes.split(' ').map((m) => MODE[m]!), presets: [{ id: 'classic', title: classic, kind: 'classic' }, ...shipped],
  };
}

const ROWS: Row[] = [
  {
    id: 'four-in-a-row', title: 'Four in a Row', family: 'board', flavour: 'skill', minutes: [3, 8], asyncFit: 'A',
    weight: 1, minCommitsEach: 3, modes: 'P S T 1', hidden: false,
    blurb: 'Drop sea-glass discs into a driftwood rack; four in a line wins.',
    more: [twist('pop-out', 'Pop Out', later), twist('five-wide', 'Five in a Row', later)],
  },
  {
    id: 'reversi', title: 'Reversi', family: 'board', flavour: 'skill', minutes: [10, 20], asyncFit: 'A',
    weight: 2, minCommitsEach: 8, modes: 'P S T 1', hidden: false,
    blurb: 'Bracket and flip two-sided pebbles; the whole board can turn on the last move.',
    more: [quick('Small board', later), twist('open-centre', 'Open centre', later)],
  },
  {
    id: 'mancala', title: 'Mancala', family: 'board', flavour: 'skill', minutes: [5, 10], asyncFit: 'A',
    weight: 1, minCommitsEach: 5, modes: 'P S T 1', hidden: false,
    blurb: 'Sow pebbles around the pits, chain extra turns, capture across the board.',
    more: [
      quick('Three pebbles'), twist('six-seeds', 'Six pebbles', later), twist('empty-capture', 'Empty capture', later),
      twist('swap-first', 'Swap after the first move', later),
    ],
  },
  {
    id: 'dots-boxes', title: 'Dots and Boxes', family: 'board', flavour: 'skill', minutes: [5, 10], asyncFit: 'A',
    weight: 1, minCommitsEach: 8, modes: 'P S T 1', hidden: false,
    blurb: 'Draw one line at a time; close a tide pool to claim it and go again.',
    more: [
      quick('Small pool', { floor: 6, blurb: '9 pools, about 15 turns. Good for playing apart.' }), twist('border', 'Border drawn', later),
      twist('big', 'Big pool', later),
    ],
  },
  {
    id: 'checkers', title: 'Checkers', family: 'board', flavour: 'skill', minutes: [10, 20], asyncFit: 'A',
    weight: 2, minCommitsEach: 8, modes: 'P S T 1', hidden: false,
    blurb: 'Forced jumps, multi-jump chains and crowned kings, explained as you play.',
    more: [twist('relaxed', 'Relaxed jumps', later), twist('giveaway', 'Giveaway', later)],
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
    more: [twist('single-shots', 'Big chart, single shots', later), twist('salvo', 'Salvo', later), twist('no-touching', 'No touching', later)],
  },
  {
    id: 'code-breaker', title: 'Code Breaker', family: 'board', flavour: 'skill', minutes: [5, 10], asyncFit: 'A',
    weight: 1, minCommitsEach: 2, modes: 'P', hidden: true,
    blurb: 'Set a secret code for your partner; they crack it in one sitting, then set one for you.',
    more: [quick('Single round', { blurb: 'One code each. Done.' }), twist('easy', 'No repeats', later), twist('hard', 'Five of eight', later)],
  },
  {
    id: 'yacht', title: 'Yacht Dice', family: 'dice', flavour: 'mix', minutes: [8, 12], asyncFit: 'A',
    weight: 2, minCommitsEach: 13, modes: 'P S 1', hidden: false,
    blurb: 'Thirteen turns of five dice; duel at your own pace, or share one card as a duet.',
    more: [quick('Lower deck', later), twist('duet', 'Duet', { weight: 2, floor: 12, later: true })],
  },
  {
    id: 'ten-thousand', title: 'Ten Thousand', family: 'dice', flavour: 'luck', minutes: [10, 15], asyncFit: 'A',
    weight: 2, minCommitsEach: 4, modes: 'P S 1', hidden: false,
    blurb: 'Push-your-luck dice: bank it or roll again and risk the lot.',
    more: [quick('To 2,500', { blurb: 'One pot of tea long.' }), twist('long', 'To 10,000', later)],
  },
  {
    id: 'gin-rummy', title: 'Gin Rummy', family: 'hands', flavour: 'mix', minutes: [5, 30], asyncFit: 'B',
    weight: 3, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: 'The classic two-hand rummy: draw, discard, knock, with auto-arranged melds and itemised scoring.',
    more: [
      quick('To 50', { blurb: 'The same rules, half the road.' }),
      { id: 'one-hand', title: 'One hand', kind: 'quick', blurb: 'A single hand decides it. About eight goes each.' },
      twist('oklahoma', 'Oklahoma', later), twist('straight', 'Straight gin', later),
    ],
  },
  {
    id: 'golf', title: 'Golf', family: 'hands', flavour: 'mix', minutes: [8, 25], asyncFit: 'A',
    weight: 2, minCommitsEach: 5, modes: 'P S 1', hidden: true, best: 'low',
    blurb: 'Six face-down cards, swap toward the lowest score, pairs in a column cancel.',
    more: [
      quick('Single hole', { blurb: "One hole, a dozen or so turns. Best when you're far apart." }),
      twist('full-nine', 'Full nine', { blurb: 'Nine holes. A long game to keep going between you.' }),
      twist('jokers', 'Jokers', { blurb: 'Two jokers in the deck, each worth two under.' }),
    ],
  },
  {
    id: 'backgammon', title: 'Backgammon', family: 'board', flavour: 'mix', minutes: [10, 25], asyncFit: 'B',
    weight: 3, minCommitsEach: 8, modes: 'P S 1', hidden: false,
    blurb: 'The full race-and-hit game with honest dice and a luck report.',
    more: [quick('Hyper', { blurb: 'Three checkers each. Over in five minutes, and anything can happen.' })],
  },
  {
    id: 'cribbage', title: 'Cribbage', family: 'hands', flavour: 'mix', minutes: [15, 30], asyncFit: 'C',
    weight: 3, minCommitsEach: 10, modes: 'P S 1', hidden: true,
    blurb: 'Fifteen-two and a peg track; counted for you with every point explained, or count it yourself.',
    more: [
      quick('To 61', { blurb: 'First to 61. The one for playing in bits.' }),
      twist('count-it', 'Count it yourself', { blurb: 'You spot the points, the otter fills in the rest. No penalty for missing any.' }),
    ],
  },
  {
    id: 'crazy-eights', title: 'Crazy Eights', family: 'hands', flavour: 'luck', minutes: [5, 20], asyncFit: 'B',
    weight: 2, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: 'Match suit or rank, eights are wild, optional action-card house rules.',
    more: [
      quick('Single hand', { blurb: 'One hand, winner takes it. The one for busy days.' }),
      twist('action', 'Action cards', { weight: 2, floor: 2, later: true }),
    ],
  },
  {
    id: 'dominoes', title: 'Dominoes', family: 'hands', flavour: 'mix', minutes: [15, 25], asyncFit: 'B',
    weight: 2, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: 'Draw and Block games with a chain that snakes neatly around a phone screen.',
    more: [
      quick('To 50', { blurb: 'Five or six rounds, about half as long.' }),
      { id: 'single', title: 'Just one round', kind: 'quick', blurb: "One deal, one winner. Best when you're playing apart." },
      twist('block', 'Block game', { blurb: "No drawing. If you can't go, you pass." }),
    ],
  },
  {
    id: 'liars-dice', title: "Liar's Dice", family: 'dice', flavour: 'bluff', minutes: [5, 10], asyncFit: 'B',
    weight: 2, minCommitsEach: 2, modes: 'P S 1', hidden: true,
    blurb: 'Five hidden dice each, rising bids, and one question: do you believe them?',
    more: [quick('Three dice each', { blurb: 'Fewer dice, faster fibs.' }), twist('spot-on', 'Spot-on calls', later), twist('no-wilds', 'No wilds', later)],
  },
  {
    id: 'gomoku', title: 'Gomoku', family: 'board', flavour: 'skill', minutes: [5, 15], asyncFit: 'A',
    weight: 1, minCommitsEach: 4, modes: 'P S T 1', hidden: false,
    blurb: 'Five in a row on a 13×13 grid, with a loupe for small cells and a swap rule for fairness.',
    more: [quick('Small grid'), twist('exactly-five', 'Exactly five')],
  },
  {
    id: 'ultimate-ttt', title: 'Ultimate Tic-Tac-Toe', family: 'board', flavour: 'skill', minutes: [5, 10], asyncFit: 'A',
    weight: 1, minCommitsEach: 8, modes: 'P S T 1', hidden: false,
    blurb: 'Nine small boards in one; your move chooses where your partner must play.',
    more: [twist('most-boards', 'Most boards breaks a tie', { blurb: 'Nobody gets three in a row? More boards wins.' })],
  },
  {
    id: 'morris', title: "Nine Men's Morris", family: 'board', flavour: 'skill', minutes: [10, 20], asyncFit: 'A',
    weight: 2, minCommitsEach: 10, modes: 'P S T 1', hidden: false,
    blurb: 'Place, slide and fly; every mill removes one of theirs.',
    more: [quick('Six men', { weight: 2, floor: 6, later: true }), twist('no-flying', 'No flying', later)],
  },
  {
    id: 'shut-the-box', title: 'Shut the Box', family: 'dice', flavour: 'luck', minutes: [3, 6], asyncFit: 'A',
    weight: 1, minCommitsEach: 3, modes: 'P S 1', hidden: false,
    blurb: 'Roll and flip tiles down; duel over five rounds or try to shut it together.',
    more: [quick('Best of three'), twist('long-box', 'Long box', later), twist('duet', 'Duet', later)],
  },
  {
    id: 'deciders', title: 'The Decider', family: 'dice', flavour: 'luck', minutes: [1, 3], asyncFit: 'A',
    weight: 1, minCommitsEach: 1, modes: 'P S 1', hidden: false,
    blurb: 'A one-minute dice duel for settling who cooks.',
    classic: 'Pig to 50',
    more: [
      twist('pig-100', 'Pig to 100', { blurb: 'The full-length game. Room for a comeback.' }), twist('war', 'One-pass War', later),
      twist('two-dice', 'Two-dice Pig', later),
    ],
  },
  {
    id: 'go', title: 'Go 9×9', family: 'board', flavour: 'skill', minutes: [10, 20], asyncFit: 'A',
    weight: 3, minCommitsEach: 10, modes: 'P S T 1', hidden: false,
    blurb: 'Small-board Go with area scoring, plus First Catch, a capture game that teaches it.',
    more: [
      quick('First Catch', { weight: 1, floor: 2, blurb: 'First to catch a stone. Three minutes.' }),
      twist('first-three', 'First to three captures', { weight: 1, floor: 5, blurb: 'A longer chase. Three stones caught wins.' }),
    ],
  },
  {
    id: 'hex', title: 'Hex', family: 'board', flavour: 'skill', minutes: [5, 15], asyncFit: 'A',
    weight: 1, minCommitsEach: 6, modes: 'P S T 1', hidden: false,
    blurb: 'Connect your two shores across a field of hexagons; there are no draws.',
    more: [quick('Small field', { blurb: 'Seven by seven. Over before the kettle boils.' }), twist('big', 'Big field', later)],
  },
  {
    id: 'race', title: 'Lagoon Lap', family: 'board', flavour: 'luck', minutes: [10, 20], asyncFit: 'B',
    weight: 2, minCommitsEach: 4, modes: 'P S 1', hidden: false,
    blurb: 'A cross-and-circle race: roll, launch, bump your partner home, with no-choice turns played for you.',
    more: [twist('four-tokens', 'Four tokens, long lap', later)],
  },
  {
    id: 'go-fish', title: 'Go Fish', family: 'hands', flavour: 'luck', minutes: [5, 10], asyncFit: 'B',
    weight: 1, minCommitsEach: 4, modes: 'P S 1', hidden: true,
    blurb: 'Ask for a rank, collect pairs, remember what they asked for.',
    more: [twist('books', 'Books of four', later)],
  },
  {
    id: 'speed', title: 'Speed', family: 'hands', flavour: 'reflex', minutes: [1, 3], asyncFit: 'live',
    weight: 1, minCommitsEach: 0, modes: 'P S', hidden: true,
    blurb: 'A real-time card race for when you are both here; no turns, just fast thumbs.',
    more: [twist('same-rank', 'Same rank also plays', { blurb: 'A nine fits on a nine, too.' })],
  },
  {
    id: 'rummy', title: 'Rummy', family: 'hands', flavour: 'mix', minutes: [5, 30], asyncFit: 'B',
    weight: 2, minCommitsEach: 6, modes: 'P S 1', hidden: true,
    blurb: "Basic rummy: meld on the table, lay off on each other's melds, go out first.",
    more: [
      quick('Seven cards', { blurb: 'Smaller hands, first to 25. About half an hour together.' }),
      { id: 'one-hand', title: 'One hand', kind: 'quick' }, twist('rummy-doubles', 'Going rummy doubles'),
    ],
  },
];

/** All 28 table games, in shelf order. */
export const TABLE_CATALOG: readonly CatalogEntry[] = ROWS.map(entry);

const BY_ID: ReadonlyMap<string, CatalogEntry> = new Map(TABLE_CATALOG.map((e) => [e.id, e]));

/** The catalog row of a game, or undefined for one this build does not know. */
export const knownEntry = (id: ModuleId): CatalogEntry | undefined => BY_ID.get(id);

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

/** What a match of this preset is worth and how many moves each of you must make first: the preset's own, else the row's. */
export function payFor(id: ModuleId, presetId?: string): { weight: 1 | 2 | 3; minCommitsEach: number } {
  const row = catalogEntry(id);
  const preset = row.presets.find((p) => p.id === presetId);
  return { weight: preset?.weight ?? row.weight, minCommitsEach: preset?.minCommitsEach ?? row.minCommitsEach };
}
