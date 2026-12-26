// Level tuning: defaults, validation, and the level cards that describe the real numbers in plain words.
import { BLUNDER_ANY, BOT_LEVELS } from './types';
import type { BotLevel, BotSpec, LevelCard, LevelTuning, Strategy } from './types';
import { TIDE_HONOUR_LINE, TIDE_LEVEL_COPY } from './copy';
import { warnOnce } from './util';

export const DEFAULT_LEVELS: Record<BotLevel, LevelTuning> = {
  ripple: {
    depth: 2, rollouts: 60, timeBoxMs: 250, blunderRate: 0.25, blunderSpan: BLUNDER_ANY, evalNoise: 60, thinkMs: [500, 900],
  },
  swell: {
    depth: 4, rollouts: 300, timeBoxMs: 500, blunderRate: 0.1, blunderSpan: 250, evalNoise: 25, thinkMs: [450, 900],
  },
  surge: {
    depth: 6, rollouts: 1200, timeBoxMs: 900, blunderRate: 0.02, blunderSpan: 80, evalNoise: 6, thinkMs: [400, 850],
  },
};

type NumberField = Exclude<keyof LevelTuning, 'thinkMs'>;
const LIMITS: Record<NumberField, { min: number; max: number; whole?: boolean; optional?: boolean }> = {
  depth: { min: 1, max: 64, whole: true, optional: true },
  rollouts: { min: 8, max: 20_000, whole: true, optional: true },
  maxNodes: { min: 100, max: 5_000_000, whole: true, optional: true },
  timeBoxMs: { min: 20, max: 1500 },
  blunderRate: { min: 0, max: 0.5 },
  blunderSpan: { min: 0, max: Infinity, optional: true },
  evalNoise: { min: 0, max: Infinity },
};
const FIELDS = Object.keys(LIMITS) as NumberField[];
const THINK_MAX = 2500;

// Which level a tuning object was made for, so `Strategy.pick` (which receives only the tuning) can tell a
// level-aware policy where it is playing.
const madeFor = new WeakMap<LevelTuning, BotLevel>();
for (const level of BOT_LEVELS) madeFor.set(DEFAULT_LEVELS[level], level);
export const levelOf = (tune: LevelTuning): BotLevel => madeFor.get(tune) ?? 'swell';

/** A clean copy inside the hard limits; every correction is reported once per owner, naming `where`. */
export function checkTuning(raw: LevelTuning, level: BotLevel, where: string, owner: object): LevelTuning {
  const out: LevelTuning = { ...raw };
  const fallback = DEFAULT_LEVELS[level];
  const report = (field: string, got: unknown, used: unknown) =>
    warnOnce(owner, `${level}.${field}`, `${where}, ${level}: ${field} ${String(got)} is out of range, using ${String(used)}.`);

  for (const field of FIELDS) {
    const { min, max, whole, optional } = LIMITS[field];
    const got = raw[field];
    if (got === undefined && optional) {
      delete out[field];
      continue;
    }
    let used: number;
    if (typeof got !== 'number' || Number.isNaN(got)) used = fallback[field] ?? min;
    else used = Math.min(max, Math.max(min, whole ? Math.round(got) : got));
    if (used !== got) report(field, got, used);
    out[field] = used;
  }

  const think = Array.isArray(raw.thinkMs) && raw.thinkMs.length === 2 && raw.thinkMs.every((n) => Number.isFinite(n))
    ? raw.thinkMs
    : fallback.thinkMs;
  const [a, b] = think.map((n) => Math.min(THINK_MAX, Math.max(0, n))) as [number, number];
  out.thinkMs = a <= b ? [a, b] : [b, a];
  if (out.thinkMs[0] !== raw.thinkMs?.[0] || out.thinkMs[1] !== raw.thinkMs?.[1]) {
    report('thinkMs', JSON.stringify(raw.thinkMs), JSON.stringify(out.thinkMs));
  }
  madeFor.set(out, level);
  return out;
}

/** The default levels with a game's own numbers spread over them. */
export function tuneLevels(patch: Partial<Record<BotLevel, Partial<LevelTuning>>>): Record<BotLevel, LevelTuning> {
  const one = (level: BotLevel) =>
    checkTuning({ ...DEFAULT_LEVELS[level], ...patch[level] }, level, 'tuneLevels', patch);
  return { ripple: one('ripple'), swell: one('swell'), surge: one('surge') };
}

/** `blunderSpan`, or its default from the slip rate. */
export function spanOf(tune: LevelTuning): number {
  if (tune.blunderSpan !== undefined) return tune.blunderSpan;
  return tune.blunderRate >= 0.2 ? BLUNDER_ANY : tune.blunderRate >= 0.05 ? 250 : 80;
}

export function strategyFor<S, M>(spec: BotSpec<S, M>, level: BotLevel): Strategy<S, M> {
  const s = spec.strategy;
  return typeof (s as Strategy<S, M>).begin === 'function' ? (s as Strategy<S, M>) : (s as Record<BotLevel, Strategy<S, M>>)[level];
}

const checked = new WeakMap<object, Record<BotLevel, LevelTuning>>();

/** Throws when a level or a strategy is missing (a programming error); otherwise the clamped tunings. */
export function checkSpec(spec: BotSpec<any, any>): Record<BotLevel, LevelTuning> {
  const known = checked.get(spec);
  if (known) return known;
  const name = spec.game.id;
  for (const level of BOT_LEVELS) {
    if (!spec.levels?.[level]) throw new Error(`Bot spec of ${name}: levels.${level} is missing.`);
    if (typeof strategyFor(spec, level)?.begin !== 'function') {
      throw new Error(`Bot spec of ${name}: there is no strategy for ${level} (a strategy needs begin(); pick() alone is not enough).`);
    }
  }
  const one = (level: BotLevel) => checkTuning(spec.levels[level], level, name, spec);
  const levels = { ripple: one('ripple'), swell: one('swell'), surge: one('surge') };
  checked.set(spec, levels);
  return levels;
}

function slipFact(rate: number): string {
  return rate > 0 ? `Slips on purpose about once in ${Math.round(1 / rate)} moves.` : 'Never slips on purpose.';
}

function noiseFact(noise: number): string | null {
  if (noise <= 0) return null;
  if (noise >= 40) return 'Often misjudges a close call.';
  if (noise >= 10) return 'Misjudges a close call now and then.';
  return 'Varies its choice when two moves are nearly as good.';
}

/** Name, blurb and facts for one level. The facts come from the real tuning, so they cannot drift from it. */
export function levelCard(spec: BotSpec<any, any>, level: BotLevel): LevelCard {
  const base = checkSpec(spec)[level];
  const strategy = strategyFor(spec, level);
  const tune = strategy.effective?.(base) ?? base;
  const noise = noiseFact(tune.evalNoise);
  return {
    level,
    ...TIDE_LEVEL_COPY[level],
    facts: [
      strategy.describe(base),
      slipFact(tune.blunderRate),
      ...(noise ? [noise] : []),
      ...(spec.disclosures?.[level] ?? []),
      ...(spec.disclosures?.all ?? []),
      TIDE_HONOUR_LINE,
    ],
  };
}
