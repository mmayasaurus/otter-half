// Every line the kit says: how-to steps, objective labels, banners, and the screen-reader sentences (spec 6.4).
import { SG_COLS, SG_GLASS } from './constants';
import type { InvalidReason, MoveTally, Objective, SgState, Special, Step } from './types';

export const SG_HOWTO: ReadonlyArray<{ title: string; body: string }> = Object.freeze([
  { title: 'Swap two neighbours', body: 'Slide a piece of glass onto the one beside it. Line up three of a kind and they chime away.' },
  { title: 'Wave', body: 'Four in a line leaves a Wave. Set it off and it sweeps a whole row or column, the way you swiped to make it.' },
  { title: 'Whirlpool', body: 'An L or a T of five spins up a Whirlpool. It clears everything around it.' },
  { title: 'Moonstone', body: 'Five in a line polish up a Moonstone. Swap it with any glass to gather every piece of that colour.' },
  { title: 'The current', body: 'The marked row drifts one step every few swaps. The pips count down, so you can plan around it.' },
  { title: 'Sand and barnacles', body: 'Clear glass on top of sand to brush it away. Clear glass beside a barnacle to crack it.' },
  { title: 'Kelp and anchors', body: 'Match a tangled piece to free it. Clear the way beneath an anchor and it sinks.' },
]);

export const RESHUFFLE_LINES: readonly string[] = Object.freeze([
  'No swaps left. The tide stirs the glass.',
  'Out of swaps. A fresh swirl coming up.',
  'Nothing lines up. The pool gets a stir.',
  'Stuck? The sea lends a paw.',
]);

export const CURRENT_LINES: readonly string[] = Object.freeze(['The current drifts.', 'Drift!', 'There goes the row.']);

/** Glass name by index, lower case: 'teal'. */
export function glassName(glass: number): string { return SG_GLASS[glass] ?? 'glass'; }

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** 'Collect 24 coral' */
export function objectiveLabel(o: Objective): string {
  switch (o.kind) {
    case 'score': return `Reach ${o.target.toLocaleString('en-US')}`;
    case 'collect': return `Collect ${o.count} ${glassName(o.glass)}`;
    case 'clear-sand': return 'Brush away all the sand';
    case 'sink-anchors': return `Sink ${count(o.count, 'anchor')}`;
    case 'crack-barnacles': return `Crack ${count(o.count, 'barnacle')}`;
  }
}

export function movesText(movesLeft: number): string {
  if (movesLeft <= 0) return 'last swap made';
  if (movesLeft === 1) return '1 swap left';
  return movesLeft <= 3 ? `${movesLeft} swaps left` : `${movesLeft} swaps`;
}

const SPECIAL_LABEL: Record<Special, string> = {
  'wave-h': 'Wave along the row', 'wave-v': 'Wave along the column', whirlpool: 'Whirlpool', moonstone: 'Moonstone',
};

/** 'Row 3, column 2: coral, Wave along the row, on sand.' */
export function describeCell(state: SgState, index: number): string {
  const cell = state.cells[index];
  if (!cell) return 'Outside the board.';
  const where = `Row ${Math.floor(index / SG_COLS) + 1}, column ${(index % SG_COLS) + 1}`;
  if (cell.hole) return `${where}: open water.`;
  const sand = cell.sand === 2 ? ', on deep sand' : cell.sand === 1 ? ', on sand' : '';
  if (cell.barnacle > 0) return `${where}: barnacle, ${count(cell.barnacle, 'hit')} left${sand}.`;
  const tile = cell.tile;
  if (!tile) return `${where}: empty${sand}.`;
  if (tile.anchor) return `${where}: anchor${sand}.`;
  if (tile.special === 'moonstone') return `${where}: Moonstone${sand}.`;
  const special = tile.special ? `, ${SPECIAL_LABEL[tile.special]}` : '';
  return `${where}: ${glassName(tile.glass)}${special}${tile.tangled ? ', tangled in kelp' : ''}${sand}.`;
}

const INVALID_LINE: Record<InvalidReason, string> = {
  'no-match': 'Not a match. Nothing spent.',
  fixed: 'That piece is held fast. Nothing spent.',
  'not-adjacent': 'Those two are not neighbours. Nothing spent.',
  'not-playing': 'This board is finished.',
};

const APPEARS: Record<Special, string> = {
  'wave-h': 'A Wave appears.', 'wave-v': 'A Wave appears.', whirlpool: 'A Whirlpool appears.', moonstone: 'A Moonstone appears.',
};

/** What the live region says after a move: 'Matched 4 teal. A Wave appears. Chain of 2. 110 points.' */
export function describeSteps(steps: readonly Step[], tally?: Pick<MoveTally, 'points' | 'chains'>): string {
  const first = steps[0];
  if (!first) return '';
  if (first.t === 'invalid') return INVALID_LINE[first.why];
  const out: string[] = [];
  const opening = steps.find((s) => s.t === 'clear');
  if (opening?.t === 'clear') {
    if (opening.groups.length > 0) out.push(`Matched ${opening.groups.map((g) => `${g.cells.length} ${glassName(g.glass)}`).join(' and ')}.`);
    else out.push(`Cleared ${count(opening.cells.length, 'piece')}.`);
  }
  let chains = 0;
  let points = 0;
  const said = new Set<string>();
  for (const s of steps) {
    if (s.t === 'special' && !said.has(APPEARS[s.special])) { said.add(APPEARS[s.special]); out.push(APPEARS[s.special]); }
    if (s.t === 'clear') { chains = Math.max(chains, s.chain); points += s.points; }
    if (s.t === 'sink') { points += s.points; out.push(s.cells.length === 1 ? 'An anchor sinks.' : `${s.cells.length} anchors sink.`); }
    if (s.t === 'finale') points += s.points;
  }
  if (tally) { chains = tally.chains; points = tally.points; }
  if (chains > 1) out.push(`Chain of ${chains}.`);
  if (points > 0) out.push(`${points.toLocaleString('en-US')} points.`);
  for (const s of steps) {
    if (s.t === 'current') out.push(`The current moved row ${s.row + 1} one step ${s.dir === 1 ? 'right' : 'left'}.`);
    if (s.t === 'reshuffle') out.push('No swaps were left, so the tide stirred the glass.');
    if (s.t === 'end') out.push(s.status === 'won' ? 'All done here. Lovely work.' : "Tide's out.");
  }
  return out.join(' ');
}

