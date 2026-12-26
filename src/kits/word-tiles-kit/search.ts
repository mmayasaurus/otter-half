// Finds every legal play. Anchor-based search over the dictionary's prefix descent: for each line and each empty
// cell next to a tile, grow a left part from the rack (or take the run already there), then extend to the right.
// Anchors are visited in order of the most they could possibly score, so a search that runs out of budget has looked
// in the best places first, and one that wants only the top few can stop early without missing any. That order depends
// on the position alone and the budget counts dictionary steps, never milliseconds, so the same position gives the
// same answer on every phone, even when the search is cut short.
import { MAX_SEARCH_WORD } from './lexicon';
import { MOORING_CELL, PREMIUM_INFO } from './rules';
import { scorePlacement } from './score';
import type { Placement, ScoredMove, SearchOptions, SearchResult, TileLexicon, TileState } from './types';

export const SEARCH_NODE_BUDGET = 300_000;

type Range = ReturnType<TileLexicon['root']>;

const A = 97;
const ALL_LETTERS = (1 << 26) - 1;
const LETTER = Array.from({ length: 26 }, (_, i) => String.fromCharCode(A + i));

/** A play in search form: one packed number per tile, `cell << 6 | blank << 5 | letter`. */
interface Candidate {
  score: number;
  tiles: readonly number[];
  down: boolean;
}

const cellOfTile = (t: number): number => t >> 6;
const isBlankTile = (t: number): boolean => (t & 32) !== 0;
const letterOfTile = (t: number): string => LETTER[t & 31]!;
const spell = (c: Candidate): string =>
  c.tiles.map((t) => (isBlankTile(t) ? letterOfTile(t).toUpperCase() : letterOfTile(t))).join('');

/** Best first; a total order, so ties never depend on how a play was found. */
function compare(a: Candidate, b: Candidate): number {
  if (a.score !== b.score) return b.score - a.score;
  if (a.tiles.length !== b.tiles.length) return b.tiles.length - a.tiles.length;
  const first = cellOfTile(a.tiles[0]!) - cellOfTile(b.tiles[0]!);
  if (first !== 0) return first;
  if (a.down !== b.down) return a.down ? 1 : -1;
  const x = spell(a);
  const y = spell(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

/**
 * Every way to give the blanks of a play to its letters. The search hands them to the last copies of a letter; when a
 * word needs a letter more often than the rack holds it, any of the copies may be the blank, and premiums decide which
 * is best. A blank never replaces a letter that would then stay on the rack: that is legal, but never worth suggesting.
 */
function blankVariants(tiles: readonly number[]): (readonly number[])[] {
  const sameLetter = (a: number, b: number): boolean => (a & 31) === (b & 31);
  const hasChoice = tiles.some((t) => isBlankTile(t) && tiles.some((other) => !isBlankTile(other) && sameLetter(t, other)));
  if (!hasChoice) return [tiles];
  const blanksFor = (list: readonly number[], tile: number): number =>
    list.filter((t) => isBlankTile(t) && sameLetter(t, tile)).length;
  const variants: number[][] = [];
  for (let mask = 1; mask < 1 << tiles.length; mask++) {
    const variant = tiles.map((t, i) => (mask & (1 << i) ? t | 32 : t & ~32));
    if (tiles.every((t) => blanksFor(variant, t) === blanksFor(tiles, t))) variants.push(variant);
  }
  return variants;
}

/** What the tiles across the line allow in one empty cell. */
interface Cross {
  /** Bit per letter that keeps the crossing run a word; all 26 when nothing crosses here. */
  masks: Int32Array;
  /** Face value of the crossing run, or −1 when there is none. */
  sums: Int32Array;
}

function crossChecks(state: TileState, step: 1 | 11, accepts: (word: string) => boolean): Cross {
  const { board, rules } = state;
  const { size } = rules;
  const masks = new Int32Array(board.length).fill(ALL_LETTERS);
  const sums = new Int32Array(board.length).fill(-1);
  for (let cell = 0; cell < board.length; cell++) {
    if (board[cell]) continue;
    const lineStart = step === 1 ? cell - (cell % size) : cell % size;
    const lineEnd = lineStart + (size - 1) * step;
    let before = '';
    let after = '';
    let sum = 0;
    for (let at = cell - step; at >= lineStart && board[at]; at -= step) {
      const tile = board[at]!;
      before = tile.letter + before;
      sum += tile.blank ? 0 : (rules.values[tile.letter] ?? 0);
    }
    for (let at = cell + step; at <= lineEnd && board[at]; at += step) {
      const tile = board[at]!;
      after += tile.letter;
      sum += tile.blank ? 0 : (rules.values[tile.letter] ?? 0);
    }
    if (!before && !after) continue;
    let mask = 0;
    for (let l = 0; l < 26; l++) if (accepts(before + LETTER[l]! + after)) mask |= 1 << l;
    masks[cell] = mask;
    sums[cell] = sum;
  }
  return { masks, sums };
}

/** One place to search from: an anchor cell, as its position along a row (`step` 1) or a column (`step` 11). */
interface Anchor {
  step: 1 | 11;
  line: number;
  anchor: number;
}

/** Empty cells next to a tile; on an empty raft, only the mooring. */
function findAnchors(state: TileState): Uint8Array {
  const { board, rules } = state;
  const { size } = rules;
  const anchors = new Uint8Array(board.length);
  let empty = true;
  for (let cell = 0; cell < board.length; cell++) {
    if (!board[cell]) continue;
    empty = false;
    const col = cell % size;
    const mark = (at: number): void => {
      if (at >= 0 && at < board.length && !board[at]) anchors[at] = 1;
    };
    mark(cell - size);
    mark(cell + size);
    if (col > 0) mark(cell - 1);
    if (col < size - 1) mark(cell + 1);
  }
  if (empty) anchors[MOORING_CELL] = 1;
  return anchors;
}

/**
 * Every legal play whose main word is a base word of 2 to 8 letters, best first. Two kinds are left out because the
 * app should not suggest them, though a person may play them: words on the deny list (unless `includeDenied`), and
 * a blank standing for a letter that would stay behind on the rack.
 */
export function searchMoves(state: TileState, lex: TileLexicon, opts: SearchOptions = {}): SearchResult {
  const { tier = 'all', limit, nodeBudget = SEARCH_NODE_BUDGET, useBlanks = true, includeDenied = false } = opts;
  if (state.phase === 'over') return { moves: [], complete: true, nodes: 0 };

  const { board, rules } = state;
  const { size } = rules;
  const rack = state.racks[state.turn];

  const inTier = (word: string): boolean => {
    if (tier === 'all') return true;
    if (tier === 'familiar' && lex.isFamiliar) return lex.isFamiliar(word);
    return lex.isCommon(word);
  };
  const allowed = (word: string): boolean => inTier(word) && (includeDenied || !lex.isDenied?.(word));
  const accepts = (word: string): boolean => lex.has(word) && allowed(word);

  // Two-letter words are not part of the descent: one mask of second letters per first letter.
  const pairs = LETTER.map((a) => LETTER.reduce((mask, b, i) => (accepts(a + b) ? mask | (1 << i) : mask), 0));

  const values = LETTER.map((ch) => rules.values[ch] ?? 0);
  const letterBonus = rules.premiums.map((p) => PREMIUM_INFO[p].letter);
  const wordBonus = rules.premiums.map((p) => PREMIUM_INFO[p].word);
  const anchors = findAnchors(state);
  const crossOf = { 1: crossChecks(state, 11, accepts), 11: crossChecks(state, 1, accepts) };

  const anchorList: Anchor[] = [];
  for (const step of [1, 11] as const) {
    for (let line = 0; line < size; line++) {
      for (let anchor = 0; anchor < size; anchor++) {
        if (anchors[step === 1 ? line * size + anchor : anchor * size + line]) anchorList.push({ step, line, anchor });
      }
    }
  }

  const counts = new Array<number>(26).fill(0);
  let blanksInRack = 0;
  for (const ch of rack) {
    if (ch === '?') blanksInRack += 1;
    else counts[ch.charCodeAt(0) - A]! += 1;
  }

  const found: Candidate[] = [];
  /** Lone tiles already reported: only those can be reached along both axes. */
  const loneSeen = new Set<number>();
  let nodes = 0;
  let stopped = false;

  const extend = (range: Range, letter: number): Range | null => {
    if (nodes >= nodeBudget) {
      stopped = true;
      return null;
    }
    nodes += 1;
    return lex.extend(range, LETTER[letter]!);
  };
  /** A dead range is dropped, except that it may still become a two-letter word (`qi`, `xu`). */
  const alive = (range: Range, depth: number): boolean => depth < 2 || !lex.isEmpty(range);

  /** The scores of the best `keep` plays so far, best first. An anchor that cannot beat the last one can be skipped. */
  const keep = limit === undefined ? Infinity : Math.max(0, limit);
  const top: number[] = [];
  const toBeat = (): number => (keep === 0 ? Infinity : top.length < keep ? -1 : top[keep - 1]!);
  const noteScore = (score: number): void => {
    if (keep === Infinity || score <= toBeat()) return;
    let at = top.length;
    while (at > 0 && top[at - 1]! < score) at -= 1;
    top.splice(at, 0, score);
    if (top.length > keep) top.pop();
  };

  const rackValues = rack.filter((ch) => ch !== '?').map((ch) => rules.values[ch] ?? 0).sort((x, y) => y - x);
  const rackMask = counts.reduce((mask, n, letter) => (n > 0 ? mask | (1 << letter) : mask), 0);

  /**
   * The most any play through this anchor could score, words aside: for every span it may fill, the best tiles on the
   * best cells. With `blanksAllowed` at least one of the tiles is a blank, because the first stage did the rest.
   * Entry n is the ceiling for a word that starts n or more cells before the anchor (0 when it starts with a run).
   */
  const ceilings = ({ step, line, anchor }: Anchor, blanksAllowed: number): number[] => {
    const cross = crossOf[step];
    const cellAt = (pos: number): number => (step === 1 ? line * size + pos : line + pos * step);
    const usable = blanksAllowed > 0 ? ALL_LETTERS : rackMask;
    const mostTiles = rackValues.length + blanksAllowed;
    let first = anchor;
    if (anchor > 0 && board[cellAt(anchor - 1)]) while (first > 0 && board[cellAt(first - 1)]) first -= 1;
    else while (first > 0 && !board[cellAt(first - 1)] && !anchors[cellAt(first - 1)]) first -= 1;
    const lastStart = board[cellAt(first)] ? first : anchor;

    const byLeft: number[] = [];
    let most = -1;
    for (let start = first; start <= lastStart; start++) {
      let laid = 0;
      let multiplier = 1;
      let crossTotal = 0;
      const own: number[] = []; // per placed tile: its letter premium, counted with the word's multiplier …
      const crossing: number[] = []; // … and its letter premium times the crossing word's multiplier
      for (let pos = start; pos < size && pos - start < MAX_SEARCH_WORD; pos++) {
        const cell = cellAt(pos);
        const there = board[cell];
        if (there) laid += there.blank ? 0 : (rules.values[there.letter] ?? 0);
        else {
          if (own.length === mostTiles || !(cross.masks[cell]! & usable)) break;
          multiplier *= wordBonus[cell]!;
          own.push(letterBonus[cell]!);
          crossing.push(cross.sums[cell]! >= 0 ? letterBonus[cell]! * wordBonus[cell]! : 0);
          if (cross.sums[cell]! >= 0) crossTotal += cross.sums[cell]! * wordBonus[cell]!;
        }
        if (pos < anchor || (pos + 1 < size && board[cellAt(pos + 1)])) continue;
        const weights = own.map((w, i) => w * multiplier + crossing[i]!).sort((x, y) => y - x);
        if (blanksAllowed > 0) weights.pop();
        const tiles = weights.reduce((sum, w, i) => sum + w * (rackValues[i] ?? 0), 0);
        const bonus = own.length === rules.rackSize ? rules.fullRackBonus : 0;
        most = Math.max(most, laid * multiplier + crossTotal + tiles + bonus);
      }
      byLeft[lastStart - start] = most;
    }
    return byLeft;
  };

  const run = (blanksAllowed: number): void => {
    let blanks = blanksAllowed;
    let onRack = rackValues.length + blanks;
    // The word under construction, as packed letters (blank bit included), and how many of them come from the rack.
    const word: number[] = [];

    const searchAnchor = ({ step, line, anchor }: Anchor, byLeft: readonly number[]): void => {
      const cross = crossOf[step];
      const cellAt = (pos: number): number => (step === 1 ? line * size + pos : line + pos * step);

      const record = (start: number, range: Range): void => {
        const length = word.length;
        if (length === 2) {
          if (!(pairs[word[0]! & 31]! & (1 << (word[1]! & 31)))) return;
        } else if (length < 2 || !lex.isComplete(range)) return;

        const tiles: number[] = [];
        let laid = 0;
        let blanksUsed = 0;
        let text = '';
        for (let i = 0; i < length; i++) {
          const packed = word[i]!;
          const cell = cellAt(start + i);
          text += LETTER[packed & 31]!;
          const there = board[cell];
          if (there) laid += there.blank ? 0 : values[packed & 31]!;
          else {
            tiles.push((cell << 6) | packed);
            if (packed & 32) blanksUsed += 1;
          }
        }
        // The blank-free stage has already reported plays without a blank.
        if (blanksAllowed > 0 && blanksUsed === 0) return;
        if (blanksUsed === 0) report(text, tiles, laid);
        else for (const variant of blankVariants(tiles)) report(text, variant, laid);
      };

      /** `laid` is the face value of the tiles of the main word that were already on the raft. */
      const report = (text: string, tiles: readonly number[], laid: number): void => {
        let base = laid;
        let multiplier = 1;
        let crossTotal = 0;
        for (const tile of tiles) {
          const cell = cellOfTile(tile);
          const face = isBlankTile(tile) ? 0 : values[tile & 31]! * letterBonus[cell]!;
          base += face;
          multiplier *= wordBonus[cell]!;
          if (cross.sums[cell]! >= 0) crossTotal += (cross.sums[cell]! + face) * wordBonus[cell]!;
        }
        const bonus = tiles.length === rules.rackSize ? rules.fullRackBonus : 0;
        const score = base * multiplier + crossTotal + bonus;
        // The score first: it is cheaper than asking the word lists, and with a limit it settles most plays.
        if (score < toBeat() || (text.length > 2 && !allowed(text))) return;

        const lone = tiles.length === 1 ? tiles[0]! : -1;
        if (lone >= 0) {
          if (loneSeen.has(lone)) return;
          loneSeen.add(lone);
        }
        // A lone tile reads across whenever it forms an across word (same rule as the scorer).
        const down = step !== 1 && (lone < 0 || cross.sums[cellOfTile(lone)]! < 0);
        noteScore(score);
        found.push({ score, tiles, down });
      };

      /**
       * Lay each letter the mask allows and carry on from there. A blank steps in only once the rack has run out of
       * that letter, so every word is walked once; `blankVariants` then moves the blanks around within it.
       */
      const tryLetters = (mask: number, range: Range, next: (range: Range) => void): void => {
        const depth = word.length + 1;
        for (let letter = 0; letter < 26; letter++) {
          if (!(mask & (1 << letter))) continue;
          const real = counts[letter]! > 0;
          if (!real && blanks === 0) continue;
          const deeper = extend(range, letter);
          if (!deeper) return;
          if (!alive(deeper, depth) && !(depth === 2 && pairs[word[0]! & 31]! & (1 << letter))) continue;
          onRack -= 1;
          if (real) counts[letter]! -= 1;
          else blanks -= 1;
          word.push(real ? letter : letter | 32);
          next(deeper);
          word.pop();
          if (real) counts[letter]! += 1;
          else blanks += 1;
          onRack += 1;
          if (stopped) return;
        }
      };

      /** `word` covers start..pos−1; `pos` is the next cell along the line. */
      const extendRight = (start: number, pos: number, range: Range): void => {
        const tile = pos < size ? board[cellAt(pos)] : null;
        if (tile) {
          if (word.length >= MAX_SEARCH_WORD) return;
          const letter = tile.letter.charCodeAt(0) - A;
          const deeper = extend(range, letter);
          if (!deeper) return;
          const depth = word.length + 1;
          if (!alive(deeper, depth) && !(depth === 2 && pairs[word[0]! & 31]! & (1 << letter))) return;
          word.push(letter);
          extendRight(start, pos + 1, deeper);
          word.pop();
          return;
        }
        if (pos > anchor) record(start, range);
        if (pos >= size || onRack === 0 || word.length >= MAX_SEARCH_WORD) return;
        if (!alive(range, word.length)) return;
        tryLetters(cross.masks[cellAt(pos)]!, range, (deeper) => extendRight(start, pos + 1, deeper));
      };

      if (anchor > 0 && board[cellAt(anchor - 1)]) {
        // The left part is the run already on the raft.
        let start = anchor - 1;
        while (start > 0 && board[cellAt(start - 1)]) start -= 1;
        let range: Range | null = lex.root();
        for (let pos = start; pos < anchor && range; pos++) {
          const letter: number = board[cellAt(pos)]!.letter.charCodeAt(0) - A;
          const depth: number = pos - start + 1;
          range = depth > MAX_SEARCH_WORD ? null : extend(range, letter);
          if (range && !alive(range, depth)) range = null;
          word.push(letter);
        }
        if (range) extendRight(start, anchor, range);
        word.length = 0;
      } else {
        // Grow the left part from the rack, over empty cells that touch nothing (so no cross-checks there).
        let room = 0;
        while (anchor - room > 0 && !board[cellAt(anchor - room - 1)] && !anchors[cellAt(anchor - room - 1)]) room += 1;
        const growLeft = (range: Range): void => {
          extendRight(anchor - word.length, anchor, range);
          // One tile must stay on the rack to cover the anchor.
          if (stopped || word.length >= room || onRack <= 1 || !alive(range, word.length)) return;
          if (byLeft[word.length + 1]! < toBeat()) return;
          tryLetters(ALL_LETTERS, range, growLeft);
        };
        growLeft(lex.root());
      }
    };

    const order = anchorList
      .map((at) => ({ at, byLeft: ceilings(at, blanksAllowed) }))
      .filter(({ byLeft }) => byLeft[0]! >= 0)
      .sort((x, y) => y.byLeft[0]! - x.byLeft[0]!); // stable: ties stay across first, then top to bottom, left to right
    for (const { at, byLeft } of order) {
      if (stopped || byLeft[0]! < toBeat()) return;
      searchAnchor(at, byLeft);
    }
  };

  run(0);
  if (blanksInRack > 0 && useBlanks) {
    if (nodes >= nodeBudget) stopped = true;
    if (!stopped) run(blanksInRack);
  }

  const ranked = found.sort(compare);
  const kept = limit === undefined ? ranked : ranked.slice(0, Math.max(0, limit));
  return {
    moves: kept.map((c) => scorePlacement(board, rules, unpack(c.tiles), state.turn)),
    complete: !stopped,
    nodes,
  };
}

function unpack(tiles: readonly number[]): Placement[] {
  return tiles.map((t) =>
    isBlankTile(t)
      ? { cell: cellOfTile(t), letter: letterOfTile(t), blank: true }
      : { cell: cellOfTile(t), letter: letterOfTile(t) },
  );
}

export function generateMoves(state: TileState, lex: TileLexicon, opts?: SearchOptions): ScoredMove[] {
  return searchMoves(state, lex, opts).moves;
}
