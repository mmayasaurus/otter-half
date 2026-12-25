// "Our numbers" (spec 4.8): what is counted, in what words, and which eight make the page. Pure.
// Every figure is a total for the two of you; nobody's share is ever read out.
import type { UsNumber } from '@/kits/us-common-kit';

export type NumberKey = Extract<
  UsNumber,
  | 'questionsTogether' | 'bottlesSent' | 'datesDone' | 'firsts' | 'itemsTicked' | 'thanksGiven' | 'doodles' | 'messagesSent'
  | 'ripplesSent' | 'squeezes' | 'memoriesKept' | 'winsShared' | 'jarsTipped' | 'raftChecks' | 'dreamsDone' | 'picksDecided'
  | 'eventsPlanned' | 'deckNights' | 'shelfFinished' | 'routinesDone' | 'runsLanded' | 'giftsGiven'
  | 'dateNightsKept' | 'todosDone' | 'tripsPacked' | 'greatMinds'
> | 'gamesPlayed';

export interface NumberDef {
  key: NumberKey;
  many: string;
  one: string;
  emoji: string;
  /** The feature a tap opens. */
  opens?: string;
}

/** In order of priority: the first eight that are not zero become tiles. */
export const NUMBER_DEFS: readonly NumberDef[] = [
  { key: 'questionsTogether', many: 'questions answered together', one: 'question answered together', emoji: '🐚', opens: 'us-tide-question' },
  { key: 'bottlesSent', many: 'bottles sent', one: 'bottle sent', emoji: '🍾', opens: 'us-bottles' },
  { key: 'datesDone', many: 'dates done', one: 'date done', emoji: '🕯️', opens: 'us-dates' },
  { key: 'firsts', many: 'firsts stamped', one: 'first stamped', emoji: '🧭', opens: 'us-dates' },
  { key: 'itemsTicked', many: 'list items ticked', one: 'list item ticked', emoji: '✅', opens: 'us-lists' },
  { key: 'thanksGiven', many: 'pieces of sea glass in the jar', one: 'piece of sea glass in the jar', emoji: '🔹', opens: 'us-jar' },
  { key: 'doodles', many: 'doodles pinned', one: 'doodle pinned', emoji: '🖍️', opens: 'us-board' },
  { key: 'gamesPlayed', many: 'games played', one: 'game played', emoji: '🎲' },
  { key: 'messagesSent', many: 'messages', one: 'message', emoji: '💬', opens: 'us-chat' },
  { key: 'ripplesSent', many: 'ripples sent', one: 'ripple sent', emoji: '🌊', opens: 'us-ripples' },
  { key: 'squeezes', many: 'squeezes', one: 'squeeze', emoji: '🐾', opens: 'us-ripples' },
  { key: 'memoriesKept', many: 'memories kept', one: 'memory kept', emoji: '🪵', opens: 'us-memories' },
  { key: 'winsShared', many: 'wins shared', one: 'win shared', emoji: '🏅', opens: 'us-ripples' },
  { key: 'jarsTipped', many: 'jars tipped out', one: 'jar tipped out', emoji: '🏺', opens: 'us-jar' },
  { key: 'raftChecks', many: 'Raft Checks held', one: 'Raft Check held', emoji: '🛟', opens: 'us-raft-check' },
  { key: 'dreamsDone', many: 'Somedays made real', one: 'Someday made real', emoji: '🌠', opens: 'us-wishes' },
  { key: 'picksDecided', many: 'fair decisions', one: 'fair decision', emoji: '⚖️', opens: 'us-picks' },
  { key: 'eventsPlanned', many: 'plans made', one: 'plan made', emoji: '📅', opens: 'us-calendar' },
  { key: 'deckNights', many: 'Lantern Decks evenings', one: 'Lantern Decks evening', emoji: '🏮', opens: 'us-decks' },
  { key: 'shelfFinished', many: 'finished together', one: 'finished together', emoji: '📚', opens: 'us-shelf' },
  { key: 'routinesDone', many: 'routines done', one: 'routine done', emoji: '🧽', opens: 'us-chores' },
  { key: 'runsLanded', many: 'shopping runs landed', one: 'shopping run landed', emoji: '🛒', opens: 'us-lists' },
  { key: 'giftsGiven', many: 'gifts given', one: 'gift given', emoji: '🎁', opens: 'us-wishes' },
  { key: 'dateNightsKept', many: 'date nights kept', one: 'date night kept', emoji: '🌙', opens: 'us-calendar' },
  { key: 'todosDone', many: 'to-dos done', one: 'to-do done', emoji: '☑️', opens: 'us-lists' },
  { key: 'tripsPacked', many: 'trips packed', one: 'trip packed', emoji: '🎒', opens: 'us-lists' },
  { key: 'greatMinds', many: 'great-minds moments', one: 'great-minds moment', emoji: '🧠', opens: 'us-lists' },
];

export type NumberValues = Partial<Record<NumberKey, number>>;

const clean = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/** The larger of each source. Two sources that count the same thing agree; they are never added up. */
export function mergeSources(...sources: readonly NumberValues[]): Record<NumberKey, number> {
  return Object.fromEntries(NUMBER_DEFS.map(({ key }) => [key, Math.max(0, ...sources.map((s) => clean(s[key])))])) as Record<NumberKey, number>;
}

export interface PlayStats {
  me: { plays: number };
  partner: { plays: number } | null;
  h2h: { plays: number };
}

/** Games one feature has seen: a match between the two counts once, a solo game once. */
export function gamesOf(s: PlayStats): number {
  const mine = clean(s.me.plays);
  const theirs = clean(s.partner?.plays);
  return Math.max(mine, theirs, mine + theirs - clean(s.h2h.plays));
}

export const gamesPlayed = (all: Iterable<PlayStats>): number => [...all].reduce((sum, s) => sum + gamesOf(s), 0);

export interface NumberRow extends NumberDef {
  value: number;
}

/** Everything that has happened at least once. A nought is never shown. */
export function shownNumbers(values: NumberValues): NumberRow[] {
  return NUMBER_DEFS.map((def) => ({ ...def, value: clean(values[def.key]) })).filter((row) => row.value > 0);
}

export const pickTiles = (values: NumberValues, max = 8): NumberRow[] => shownNumbers(values).slice(0, max);

export const labelFor = (def: Pick<NumberDef, 'one' | 'many'>, value: number): string => (value === 1 ? def.one : def.many);
