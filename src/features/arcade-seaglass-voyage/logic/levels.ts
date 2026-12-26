// Level numbering, islands, comfort-adjusted moves and "what is new on this level".
import { VOYAGE_LEVELS, createState, type LevelDef } from '@/kits/arcade-seaglass-kit';
import { CHAPTER_LEN, COMFORT_MOVES, MIN_LEVEL_MOVES, OPEN_SEA, type Comfort } from './constants';
import { drawOpenSea, settleOpenSea } from './openSea';

/** Number of bundled campaign levels. */
export function campaignLen(): number { return VOYAGE_LEVELS.length; }

/** 0-based island of level n (levels count from 1). */
export function chapterOf(n: number): number { return Math.floor((n - 1) / CHAPTER_LEN); }
/** 0-based position of level n inside its island. */
export function slotOf(n: number): number { return (n - 1) % CHAPTER_LEN; }
export function firstLevelOf(chapter: number): number { return chapter * CHAPTER_LEN + 1; }
export function campaignChapters(len: number = campaignLen()): number { return Math.ceil(len / CHAPTER_LEN); }
/** Last level of a campaign island; a short last island simply ends early. Open Sea leagues are always twelve. */
export function lastLevelOf(chapter: number, len: number = campaignLen()): number {
  const full = (chapter + 1) * CHAPTER_LEN;
  return chapter < campaignChapters(len) ? Math.min(len, full) : full;
}
export function isOpenSea(n: number, len: number = campaignLen()): boolean { return n > len; }
/** 1-based Open Sea league of a level beyond the campaign. */
export function leagueOf(n: number, len: number = campaignLen()): number {
  return chapterOf(n) - campaignChapters(len) + 1;
}

export function isLevel(n: number): boolean { return Number.isInteger(n) && n >= 1 && (OPEN_SEA || n <= VOYAGE_LEVELS.length); }

const settled = new Map<number, LevelDef>();
const settling = new Map<number, Promise<LevelDef>>();
const drawnBands = new Map<number, LevelDef['band']>();

/** Level n when it is at hand: a bundled one always is, an Open Sea one once it has been charted. */
export function levelNow(n: number): LevelDef | null {
  if (!isLevel(n)) return null;
  return n <= VOYAGE_LEVELS.length ? VOYAGE_LEVELS[n - 1] : settled.get(n) ?? null;
}

const breathe = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });

/** Level n without holding up the screen: Open Sea levels are worked out a few steps at a time. */
export function chartLevel(n: number): Promise<LevelDef> {
  const ready = levelNow(n);
  if (ready) return Promise.resolve(ready);
  if (!isLevel(n)) return Promise.reject(new RangeError(`level ${n} is not on the chart`));
  let job = settling.get(n);
  if (!job) {
    job = (async () => {
      const work = settleOpenSea(n);
      let step = work.next();
      while (!step.done) { await breathe(); step = work.next(); }
      settled.set(n, step.value);
      return step.value;
    })();
    settling.set(n, job);
    const forget = (): void => { settling.delete(n); };
    job.then(forget, forget);
  }
  return job;
}

/** How hard level n means to be. Cheap even for the Open Sea. */
export function bandOf(n: number): LevelDef['band'] | null {
  const ready = levelNow(n);
  if (ready || !isLevel(n)) return ready?.band ?? null;
  let band = drawnBands.get(n);
  if (!band) { band = drawOpenSea(n).band; drawnBands.set(n, band); }
  return band;
}

/** Comfort changes the move count only: calm +5, rolling 0, choppy -3, never below six. */
export function adjustMoves(moves: number, comfort: Comfort): number {
  return Math.max(MIN_LEVEL_MOVES, moves + COMFORT_MOVES[comfort]);
}
/** The level as played at a comfort level. Objectives and star thresholds are untouched. */
export function withComfort(level: LevelDef, comfort: Comfort): LevelDef {
  const moves = adjustMoves(level.moves, comfort);
  return moves === level.moves ? level : { ...level, moves };
}
/** "24 moves" or "29 moves (24 + 5, calm)". */
export function movesText(level: LevelDef, comfort: Comfort): string {
  const moves = adjustMoves(level.moves, comfort);
  if (moves === level.moves) return `${moves} moves`;
  const diff = moves - level.moves;
  return `${moves} moves (${level.moves} ${diff > 0 ? '+' : '−'} ${Math.abs(diff)}, ${comfort})`;
}
/** The pill beside a board. */
export function movesLeftText(left: number): string {
  if (left <= 0) return 'last move made';
  if (left <= 3) return left === 1 ? '1 move left' : `${left} moves left`;
  return `${left} moves`;
}

export type LevelElement = 'current' | 'sand' | 'deep-sand' | 'barnacle' | 'tangle' | 'anchor' | 'holes' | 'six-glass';
export type TipKey = LevelElement | 'wave' | 'whirlpool' | 'moonstone';
export const ELEMENTS: readonly LevelElement[] =
  ['current', 'sand', 'deep-sand', 'barnacle', 'tangle', 'anchor', 'holes', 'six-glass'];

/** Which elements a level contains, read off a throwaway starting board. */
export function levelElements(level: LevelDef): Set<LevelElement> {
  const found = new Set<LevelElement>();
  if (level.current) found.add('current');
  if (level.glasses === 6) found.add('six-glass');
  const state = createState(level, 1);
  for (const cell of state.cells) {
    if (cell.hole) { found.add('holes'); continue; }
    if (cell.sand > 0) found.add('sand');
    if (cell.sand === 2) found.add('deep-sand');
    if (cell.barnacle > 0) found.add('barnacle');
    if (cell.tile?.tangled) found.add('tangle');
    if (cell.tile?.anchor) found.add('anchor');
  }
  return found;
}

/** For each element, the first level (1-based) of `levels` that contains it. */
export function elementIntro(levels: readonly LevelDef[]): Partial<Record<LevelElement, number>> {
  const first: Partial<Record<LevelElement, number>> = {};
  let missing = ELEMENTS.length;
  for (let i = 0; i < levels.length && missing > 0; i++) {
    for (const el of levelElements(levels[i])) {
      if (first[el] === undefined) { first[el] = i + 1; missing--; }
    }
  }
  return first;
}

let introCache: Partial<Record<LevelElement, number>> | null = null;
/** ELEMENT_INTRO of the spec: computed once, lazily, from the bundled campaign. */
export function campaignElementIntro(): Partial<Record<LevelElement, number>> {
  introCache ??= elementIntro(VOYAGE_LEVELS);
  return introCache;
}

/** The three specials are introduced on fixed early levels. */
export const SPECIAL_TIP_LEVEL: Record<'wave' | 'whirlpool' | 'moonstone', number> = { wave: 2, whirlpool: 4, moonstone: 7 };

/** Tip cards the intro of level n shows. */
export function tipsFor(n: number, intro: Partial<Record<LevelElement, number>> = campaignElementIntro()): TipKey[] {
  const tips: TipKey[] = [];
  for (const key of ['wave', 'whirlpool', 'moonstone'] as const) if (SPECIAL_TIP_LEVEL[key] === n) tips.push(key);
  for (const el of ELEMENTS) if (intro[el] === n) tips.push(el);
  return tips;
}
