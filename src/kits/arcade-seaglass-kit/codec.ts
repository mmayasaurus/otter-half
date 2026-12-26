// serializeState / deserializeState: one short ASCII string per board (spec 5.3).
//
//   sg1.<rules>.<level>.<cells>.<movesLeft>.<movesMade>.<score>.<currentIn>.<rng>.<status>.<progress>
//
// Numbers are base 36. The level is a reference when it can be rebuilt exactly (v = bundled voyage level,
// g = generated, f = free play); any other level, for example one with comfort-adjusted moves, is inlined (x).
import { packCells, unpackCells } from './deps';
import { ANCHOR, type Bytes, bytesOf, decodeCells, glassOf, HOLE, isBarnacle, isGlass, MOONSTONE, rememberBytes, TILE_BITS } from './board';
import { SG_CELLS, SG_RULES_VERSION } from './constants';
import { freePlayLevel, generateLevel } from './levels/generate';
import { VOYAGE_LEVELS } from './levels/levels.generated';
import type { LevelDef, SgState } from './types';

export class SgCodecError extends Error {
  reason: 'format' | 'rules-version' | 'level';
  constructor(reason: 'format' | 'rules-version' | 'level', message?: string) {
    super(message ?? `This board cannot be read (${reason}).`);
    this.name = 'SgCodecError';
    this.reason = reason;
  }
}

// ---------- level equality and references ----------

function sameJson(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) if (!sameJson(left[key], right[key])) return false;
  return true;
}

const rebuilt = new Map<string, LevelDef>();

/** The level a reference stands for, or null when it cannot be resolved. */
function levelFromRef(ref: string): LevelDef | null {
  const known = rebuilt.get(ref);
  if (known) return known;
  let level: LevelDef | null = null;
  if (/^v[0-9a-z]{1,4}$/.test(ref)) return VOYAGE_LEVELS[parseInt(ref.slice(1), 36)] ?? null;
  const parts = /^([gf])([0-9a-z]+)-([0-9a-z]+)$/.exec(ref);
  if (!parts) return null;
  const x = parseInt(parts[2], 36);
  const y = parseInt(parts[3], 36);
  if (x > 0xffffffff || y > 0xffffffff) return null;
  if (parts[1] === 'g') {
    if (x > 100000) return null;
    level = generateLevel(x, y);
  } else {
    if (y < 1 || y > 999) return null;
    level = freePlayLevel(x, y);
  }
  if (rebuilt.size >= 32) rebuilt.delete(rebuilt.keys().next().value as string);
  rebuilt.set(ref, level);
  return level;
}

/** The reference form an id allows, or null. Ids write positions and moves in decimal, seeds in base 36. */
function refForId(id: string): string | null {
  const voyage = /^v-(\d{3})$/.exec(id);
  if (voyage) return `v${(Number(voyage[1]) - 1).toString(36)}`;
  const generated = /^g-(\d+)-([0-9a-z]+)$/.exec(id);
  if (generated) return `g${Number(generated[1]).toString(36)}-${generated[2]}`;
  const free = /^f-([0-9a-z]+)-(\d+)$/.exec(id);
  if (free) return `f${free[1]}-${Number(free[2]).toString(36)}`;
  return null;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toBase64Url(text: string): string {
  return packCells(new TextEncoder().encode(text), 8);
}
function fromBase64Url(packed: string): string {
  for (let i = 0; i < packed.length; i++) if (!ALPHABET.includes(packed[i])) throw new SgCodecError('level');
  return new TextDecoder('utf-8', { fatal: true }).decode(unpackCells(packed, 8, Math.floor((packed.length * 3) / 4)));
}

const refs = new WeakMap<LevelDef, string>();

function refOf(level: LevelDef): string {
  const cached = refs.get(level);
  if (cached) return cached;
  const candidate = refForId(level.id);
  const source = candidate ? levelFromRef(candidate) : null;
  const ref = candidate && source && sameJson(source, level) ? candidate : `x${toBase64Url(JSON.stringify(level))}`;
  refs.set(level, ref);
  return ref;
}

const isInt = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;

/** Shape check for an inlined level: enough that the engine can run it without surprises. */
function isLevelShape(v: unknown): v is LevelDef {
  if (typeof v !== 'object' || v === null) return false;
  const l = v as Partial<LevelDef>;
  if (typeof l.id !== 'string' || !isInt(l.index, 0, 1e6) || !isInt(l.glasses, 3, 6) || !isInt(l.moves, 0, 999)) return false;
  if (typeof l.mask !== 'string' || (l.presets !== undefined && typeof l.presets !== 'string')) return false;
  if (l.specials !== undefined && !isInt(l.specials, 0, 3)) return false;
  if (l.band !== 'calm' && l.band !== 'rolling' && l.band !== 'choppy') return false;
  if (!Array.isArray(l.stars) || l.stars.length !== 3 || !l.stars.every((s) => Number.isFinite(s))) return false;
  if (l.current !== undefined) {
    const c = l.current;
    if (typeof c !== 'object' || c === null || !isInt(c.row, 0, 7) || !isInt(c.every, 1, 99) || (c.dir !== 1 && c.dir !== -1)) return false;
  }
  if (!Array.isArray(l.objectives)) return false;
  return l.objectives.every((o) => {
    if (typeof o !== 'object' || o === null) return false;
    switch (o.kind) {
      case 'score': return Number.isFinite(o.target);
      case 'collect': return isInt(o.glass, 0, 5) && Number.isFinite(o.count);
      case 'clear-sand': return true;
      case 'sink-anchors': case 'crack-barnacles': return Number.isFinite(o.count);
      default: return false;
    }
  });
}

function resolveLevel(ref: string, given: LevelDef | undefined): LevelDef {
  if (ref[0] === 'x') {
    let parsed: unknown;
    try { parsed = JSON.parse(fromBase64Url(ref.slice(1))); } catch { throw new SgCodecError('level'); }
    if (!isLevelShape(parsed)) throw new SgCodecError('level');
    if (given && given.id !== parsed.id) throw new SgCodecError('level', `This board belongs to level ${parsed.id}, not ${given.id}.`);
    return given ?? parsed;
  }
  if (given) {
    if (refForId(given.id) !== ref) throw new SgCodecError('level', `This board does not belong to level ${given.id}.`);
    return given;
  }
  const level = levelFromRef(ref);
  if (!level) throw new SgCodecError('level');
  return level;
}

// ---------- states ----------

const STATUS = { playing: 'p', won: 'w', lost: 'l' } as const;
const STATUS_BACK: Record<string, SgState['status']> = { p: 'playing', w: 'won', l: 'lost' };

export function serializeState(state: SgState): string {
  const n = (v: number): string => v.toString(36);
  return [
    'sg1', n(SG_RULES_VERSION), refOf(state.level), packCells(bytesOf(state), 8), n(state.movesLeft), n(state.movesMade),
    n(state.score), n(state.currentIn), n(state.rng), STATUS[state.status], state.progress.map(n).join(','),
  ].join('.');
}

/**
 * Can these cells stand on this level? Holes sit exactly where the level has them, and every other cell holds a
 * barnacle or a piece the level can have. A damaged string that still spells such a board cannot be told apart.
 */
function fitsLevel(b: Bytes, level: LevelDef): boolean {
  const holes = level.mask ? unpackCells(level.mask, 1, SG_CELLS) : null;
  return b.every((c, i) => {
    if (c >> 6 === 3) return false;
    if (holes?.[i]) return c === HOLE;
    const tile = c & TILE_BITS;
    return isGlass(c) ? glassOf(c) < level.glasses : isBarnacle(c) || tile === ANCHOR || tile === MOONSTONE;
  });
}

function num(text: string): number {
  if (!/^[0-9a-z]{1,10}$/.test(text)) throw new SgCodecError('format');
  return parseInt(text, 36);
}

export function deserializeState(packed: string, level?: LevelDef): SgState {
  const parts = typeof packed === 'string' ? packed.split('.') : [];
  if (parts[0] !== 'sg1' || parts.length < 2) throw new SgCodecError('format');
  if (num(parts[1]) !== SG_RULES_VERSION) throw new SgCodecError('rules-version');
  if (parts.length !== 11) throw new SgCodecError('format');
  const status = STATUS_BACK[parts[9]];
  if (!status) throw new SgCodecError('format');
  let bytes: Uint8Array;
  try { bytes = unpackCells(parts[3], 8, SG_CELLS); } catch { throw new SgCodecError('format'); }
  const def = resolveLevel(parts[2], level);
  let fits = false;
  try { fits = fitsLevel(bytes, def); } catch { throw new SgCodecError('level'); } // an inlined level with a broken mask
  if (!fits) throw new SgCodecError('format');
  const progress = parts[10] === '' ? [] : parts[10].split(',').map(num);
  if (progress.length !== def.objectives.length) throw new SgCodecError('format');
  const currentIn = num(parts[7]);
  if (currentIn > (def.current?.every ?? 0)) throw new SgCodecError('format');
  const state: SgState = {
    level: def, cells: decodeCells(bytes), movesLeft: num(parts[4]), movesMade: num(parts[5]), score: num(parts[6]),
    progress, currentIn, rng: num(parts[8]) >>> 0, status,
  };
  rememberBytes(state, bytes);
  return state;
}
