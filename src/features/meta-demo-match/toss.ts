// Tide Toss — the example of simultaneous turns (docs/api/match.md section 12): both choose at the same time, the
// choices are revealed together. Shell scoops kelp, kelp calms the wave, the wave washes the shell away.
import { defineGame, IllegalMove, type Seat } from '@/core/match/game';

export type Pick = 'shell' | 'kelp' | 'wave';
export const PICKS: readonly Pick[] = ['shell', 'kelp', 'wave'];
/** Each pick beats the one it maps to. */
export const BEATS: Record<Pick, Pick> = { shell: 'kelp', kelp: 'wave', wave: 'shell' };
export const TARGET = 2;

export interface TossRound {
  /** By seat. */
  picks: [Pick, Pick];
  winner: Seat | null;
}
export interface TossState {
  scores: [number, number];
  /** Seat 0's pick between the two halves of a step; never set in a stored match. */
  held: Pick | null;
  last: TossRound | null;
}
export interface TossMove {
  pick: Pick;
}

const over = (s: TossState): boolean => Math.max(...s.scores) >= TARGET;

export const tossGame = defineGame<TossState, TossMove>({
  id: 'meta-demo-match.toss',
  name: 'Tide Toss',
  icon: '🌊',
  setup: () => ({ scores: [0, 0], held: null, last: null }),
  turn: (s) => (over(s) ? null : s.held ? 1 : 'both'),
  moves: (s, seat) => (over(s) || (s.held && seat === 0) ? [] : PICKS.map((pick) => ({ pick }))),
  move: (s, { pick }, seat) => {
    if (over(s)) throw new IllegalMove('This game is already over');
    if (!PICKS.includes(pick)) throw new IllegalMove('Pick shell, kelp or wave');
    if (seat === 0) {
      if (s.held) throw new IllegalMove('You have already picked');
      return { ...s, held: pick };
    }
    if (!s.held) return s; // seat 1's half checked on its own: nothing to score yet
    const winner: Seat | null = s.held === pick ? null : BEATS[s.held] === pick ? 0 : 1;
    const [a, b] = s.scores;
    return { scores: [a + (winner === 0 ? 1 : 0), b + (winner === 1 ? 1 : 0)], held: null, last: { picks: [s.held, pick], winner } };
  },
  result: (s) => (over(s) ? { winner: s.scores[0] > s.scores[1] ? 0 : 1, reason: 'target', scores: s.scores } : null),
  ai: (_s, _seat, _level, rng) => ({ pick: rng.pick(PICKS) }),
  aiLevels: ['easy'],
  summary: (s) => `${s.scores[0]} – ${s.scores[1]}`,
});
