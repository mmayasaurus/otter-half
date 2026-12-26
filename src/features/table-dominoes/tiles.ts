// The double-six set: 28 tiles, ids 0..27 (spec 4.1). Pure, and safe in the bot's worker.
export interface Tile { readonly hi: number; readonly lo: number }

export const TILE_COUNT = 28;
/** Every number appears on seven tiles. */
export const PER_NUMBER = 7;
/** Pips on the whole set. */
export const SET_PIPS = 168;

/** `TILES[id]`: 0-0, 1-0, … 6-0, 1-1, 2-1, … 6-6. */
export const TILES: readonly Tile[] = Array.from({ length: 7 }, (_, lo) => Array.from({ length: 7 - lo }, (_, k) => ({ hi: lo + k, lo }))).flat();

export const idOf = (hi: number, lo: number): number => (lo * (13 - lo)) / 2 + hi;

/** False for HIDDEN and anything else that is not a face. */
export const isFace = (id: number): boolean => Number.isInteger(id) && id >= 0 && id < TILE_COUNT;

/** A hidden tile counts as nothing. */
export const pipsOf = (id: number): number => (isFace(id) ? TILES[id]!.hi + TILES[id]!.lo : 0);
export const pipSum = (ids: readonly number[]): number => ids.reduce((sum, id) => sum + pipsOf(id), 0);
export const isDouble = (id: number): boolean => isFace(id) && TILES[id]!.hi === TILES[id]!.lo;
export const has = (id: number, n: number): boolean => isFace(id) && (TILES[id]!.hi === n || TILES[id]!.lo === n);

/** Written: "6-4". */
export const tileName = (id: number): string => (isFace(id) ? `${TILES[id]!.hi}-${TILES[id]!.lo}` : 'a tile');

const WORDS = ['blank', 'one', 'two', 'three', 'four', 'five', 'six'];
/** Spoken: "five", "blank". */
export const numberWord = (n: number): string => WORDS[n] ?? String(n);
/** Spoken, several of them: "fives", "blanks". */
export const numberWords = (n: number): string => (n === 6 ? 'sixes' : `${numberWord(n)}s`);
/** Spoken: "six-four", "double five". */
export function tileWords(id: number): string {
  if (!isFace(id)) return 'a hidden tile';
  const { hi, lo } = TILES[id]!;
  return hi === lo ? `double ${numberWord(hi)}` : `${numberWord(hi)}-${numberWord(lo)}`;
}
/** The numbers in a bit set, low to high (see `voids` in rules.ts). */
export const numbersIn = (bits: number): number[] => Array.from({ length: 7 }, (_, n) => n).filter((n) => (bits & (1 << n)) !== 0);
