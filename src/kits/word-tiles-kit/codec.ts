// The compact log: one short string per move. 'p' + (cell in base 36, two characters + letter) per tile, ordered
// by cell, uppercase for a blank · 's' + letters · '-'.
import { CELL_COUNT } from './rules';
import type { Move, Placement } from './types';
import { canonicalTiles } from './validate';

const PLACE = /^p(?:[0-9a-z]{2}[a-zA-Z]){1,7}$/;
const SWAP = /^s[a-z?]{1,7}$/;

export function encodeMove(move: Move): string {
  let code = '-';
  if (move.kind === 'swap') code = `s${move.letters.join('')}`;
  else if (move.kind === 'place') {
    code = 'p';
    for (const t of canonicalTiles(move.tiles)) {
      code += t.cell.toString(36).padStart(2, '0') + (t.blank ? t.letter.toUpperCase() : t.letter);
    }
  }
  decodeMove(code); // refuse to write a log entry that nobody could read back
  return code;
}

export function decodeMove(code: string): Move {
  if (code === '-') return { kind: 'pass' };
  if (SWAP.test(code)) return { kind: 'swap', letters: [...code.slice(1)] };
  if (PLACE.test(code)) {
    const tiles: Placement[] = [];
    let previous = -1;
    for (let i = 1; i < code.length; i += 3) {
      const cell = parseInt(code.slice(i, i + 2), 36);
      const shown = code[i + 2]!;
      const letter = shown.toLowerCase();
      if (cell <= previous || cell >= CELL_COUNT) throw new Error(`Not a Raft Tiles move: ${code}`);
      previous = cell;
      tiles.push(shown === letter ? { cell, letter } : { cell, letter, blank: true });
    }
    return { kind: 'place', tiles };
  }
  throw new Error(`Not a Raft Tiles move: ${String(code)}`);
}

export function encodeMoves(moves: readonly Move[]): string[] {
  return moves.map(encodeMove);
}
export function decodeMoves(codes: readonly string[]): Move[] {
  return codes.map(decodeMove);
}
