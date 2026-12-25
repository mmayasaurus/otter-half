// Same Wavelength — pure rules. Both partners secretly pick a number from 1 to 10 for a prompt; the closer the
// picks, the more points the pair scores together. Played in rounds, on any schedule.

export interface WavePrompt {
  /** The question. */
  text: string;
  /** What 1 and 10 mean. */
  low: string;
  high: string;
}

/** Freshly written prompts — light, inclusive, nothing that assumes how a couple lives. */
export const PROMPTS: readonly WavePrompt[] = [
  { text: 'How good an idea is breakfast for dinner?', low: 'Chaos', high: 'Genius' },
  { text: 'How loud should music be while cooking?', low: 'A whisper', high: 'Kitchen concert' },
  { text: 'How early is "on time" for a train?', low: 'Doors closing', high: 'An hour before' },
  { text: 'How spicy is the ideal bowl of noodles?', low: 'Mild as milk', high: 'Tears of joy' },
  { text: 'How much planning does a perfect day off need?', low: 'None at all', high: 'A colour-coded list' },
  { text: 'How brave are we feeling about a haircut right now?', low: 'Just a trim', high: 'Surprise me' },
  { text: 'How many blankets belong on a sofa?', low: 'Zero', high: 'A nest' },
  { text: 'How acceptable is talking during a film?', low: 'Never', high: 'Running commentary' },
  { text: 'How long should a good walk be?', low: 'Round the block', high: 'Until the map ends' },
  { text: 'How seriously should board game rules be taken?', low: 'Loose guidance', high: 'Sacred law' },
  { text: 'How cold is too cold for a swim?', low: 'Anything under bath-warm', high: 'Ice is fine' },
  { text: 'How much garlic is the right amount?', low: 'A hint', high: 'Measure with the heart' },
  { text: 'How tidy does a desk need to be to think?', low: 'Creative heap', high: 'One pen, parallel' },
  { text: 'How good are we at keeping a surprise secret?', low: 'Spilled by lunch', high: 'Vault' },
  { text: 'How big should a snack for a long drive be?', low: 'One apple', high: 'A full picnic' },
  { text: 'How scary can a film be before bedtime?', low: 'Cartoon ghosts', high: 'Lights-on-all-night' },
];

export const MIN_PICK = 1;
export const MAX_PICK = 10;

export function isValidPick(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= MIN_PICK && n <= MAX_PICK;
}

/** Deterministic prompt order for a game: a different walk through the list each game, no repeats until all are used. */
export function promptIndex(game: number, round: number, count = PROMPTS.length): number {
  // Step sizes coprime with the count visit every prompt once per cycle.
  const steps = [1, 3, 5, 7, 9, 11, 13, 15].filter((s) => gcd(s, count) === 1);
  const step = steps[(Math.max(1, game) - 1) % steps.length];
  const offset = ((Math.max(1, game) - 1) * 5) % count;
  return (offset + (Math.max(1, round) - 1) * step) % count;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export function promptFor(game: number, round: number): WavePrompt {
  return PROMPTS[promptIndex(game, round)];
}

export interface Closeness {
  /** How far apart the two picks are (0–9). */
  diff: number;
  /** Points for the pair: 10 for a perfect match, then 7, 5, 3, 1 … and 0 beyond four apart. */
  points: number;
  label: string;
}

const POINTS = [10, 7, 5, 3, 1];
const LABELS = ['Same wavelength!', 'So close', 'Nearly in tune', 'Same ocean, different waves', 'A little choppy'];

export function closeness(a: number, b: number): Closeness {
  const diff = Math.abs(a - b);
  return {
    diff,
    points: POINTS[diff] ?? 0,
    label: LABELS[diff] ?? 'Opposite shores — worth a chat',
  };
}

export interface WaveRound {
  round: number;
  prompt: number;
  /** Picks by member id. */
  picks: Record<string, number>;
  points: number;
}

/** The durable room state (kept small: only the last few rounds are remembered). */
export interface WaveState {
  /** Points the pair has scored together this game. */
  total: number;
  /** Rounds scored this game. */
  played: number;
  /** Perfect matches this game. */
  perfect: number;
  /** Most recent rounds, newest first (at most HISTORY_MAX). */
  history: WaveRound[];
}

export const HISTORY_MAX = 5;
export const INITIAL_WAVE: WaveState = { total: 0, played: 0, perfect: 0, history: [] };

/**
 * Fold a revealed round into the room state. Idempotent per round: scoring the same round twice (both phones
 * tap "next" at once) changes nothing the second time.
 */
export function scoreRound(state: WaveState, game: number, round: number, picks: Record<string, number>): WaveState {
  if (state.history.some((h) => h.round === round)) return state;
  const values = Object.values(picks);
  if (values.length !== 2 || !values.every(isValidPick)) return state;
  const { points, diff } = closeness(values[0], values[1]);
  const entry: WaveRound = { round, prompt: promptIndex(game, round), picks, points };
  return {
    total: state.total + points,
    played: state.played + 1,
    perfect: state.perfect + (diff === 0 ? 1 : 0),
    history: [entry, ...state.history].slice(0, HISTORY_MAX),
  };
}

/** Average points per round, one decimal — "how in tune are we". */
export function inTune(state: WaveState): string {
  return state.played === 0 ? '–' : (state.total / state.played).toFixed(1);
}
