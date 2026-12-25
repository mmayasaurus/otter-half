// Roll events, the roll list built from a match's turn records, and the words around a roll.
import { HIDDEN, type Seat, type TableEvent } from '@/kits/table-core-kit';
import { BLANK, type DiceRollEvent, type RollRecord } from './types';

/** The event a game's `apply` returns for a roll. */
export function rollEvent(seat: Seat, dice: readonly number[], kept?: readonly boolean[]): DiceRollEvent {
  return kept ? { t: 'roll', seat, dice: [...dice], kept: [...kept] } : { t: 'roll', seat, dice: [...dice] };
}

type Picked = { seat?: Seat; dice: number[]; kept?: boolean[] };

function defaultPick(e: TableEvent): Picked | null {
  if (e.t !== 'roll' || !Array.isArray(e.dice)) return null;
  return { seat: e.seat, dice: e.dice as number[], kept: Array.isArray(e.kept) ? (e.kept as boolean[]) : undefined };
}

/** Every roll of a match in order, ready for `luckReport` and `RollHistory`. */
export function collectRolls(
  turns: readonly { n: number; seat: Seat; events: readonly TableEvent[] }[],
  pick: (e: TableEvent, turn: { n: number; seat: Seat }) => Picked | null = defaultPick,
): RollRecord[] {
  const rolls: RollRecord[] = [];
  for (const turn of [...turns].sort((a, b) => a.n - b.n)) {
    for (const e of turn.events) {
      const p = pick(e, turn);
      if (!p || p.dice.length === 0) continue;
      const roll: RollRecord = { seat: p.seat ?? e.seat ?? turn.seat, dice: [...p.dice], commitNo: turn.n };
      if (p.kept) roll.kept = [...p.kept];
      rolls.push(roll);
    }
  }
  return rolls;
}

/** "6·6·3". Hidden dice read "?", empty slots "–". */
export function diceText(dice: readonly number[], sep = '·'): string {
  return dice.map((v) => (v === HIDDEN ? '?' : v === BLANK ? '–' : String(v))).join(sep);
}

/** "6, 6 and 3" */
function list(items: readonly (string | number)[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "a 4", "an 8", or the plain list when there are several. */
function faces(values: readonly number[]): string {
  if (values.length !== 1) return list(values);
  const v = values[0]!;
  return `${v === 8 || v === 11 || v === 18 ? 'an' : 'a'} ${v}`;
}

/** What a group of dice shows, with face-down dice described by count only. */
function phrase(dice: readonly number[]): string {
  const real = dice.filter((v) => v >= 1);
  const hidden = dice.filter((v) => v === HIDDEN).length;
  const back = hidden === 1 ? '1 hidden die' : `${hidden} hidden dice`;
  if (hidden === 0) return faces(real);
  return real.length === 0 ? back : `${real.join(', ')} and ${back}`;
}

/** One line for the move log and screen readers: "Sam kept 6 and 6, and rolled 4, 1 and 5." */
export function describeRoll(name: string, dice: readonly number[], kept?: readonly boolean[]): string {
  const shown = dice.map((v, i) => ({ v, kept: kept?.[i] === true })).filter((d) => d.v !== BLANK);
  const keptDice = shown.filter((d) => d.kept).map((d) => d.v);
  const fresh = shown.filter((d) => !d.kept).map((d) => d.v);
  if (keptDice.length === 0) return fresh.length === 0 ? `${name} rolled no dice.` : `${name} rolled ${phrase(fresh)}.`;
  if (fresh.length === 0) return `${name} kept ${phrase(keptDice)}.`;
  return `${name} kept ${phrase(keptDice)}, and rolled ${phrase(fresh)}.`;
}

/** "Roll" · "Roll · 2 left" · "No rolls left" */
export function rollLabel(left?: number, label = 'Roll'): string {
  if (left === undefined) return label;
  return left >= 1 ? `${label} · ${left} left` : 'No rolls left';
}
