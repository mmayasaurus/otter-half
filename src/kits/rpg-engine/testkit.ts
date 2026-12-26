/** Helpers for this kit's own tests. Not exported from the kit. */
import type {
  Action, BattleEvent, BattleState, CallingId, ContentIndex, EncounterDef, Id, Mod, PartySnapshot, StandingOrders, TraitId, Tuning, Unit,
} from './types';
import { echoAction, legalActions, resolveRound, startBattle, stream, streamInt } from './index';
import { fixtures } from './fixtures';
import { deriveStats } from './progress';

export const { index } = fixtures;
export const CALLINGS: readonly CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];
/** All 21 pairs, mirrored ones included. */
export const PAIRS: readonly (readonly [CallingId, CallingId])[] = CALLINGS.flatMap((a, i) => CALLINGS.slice(i).map((b) => [a, b] as const));

export interface PartyOpts {
  level?: number; tuning?: Tuning; tether?: number; buffs?: Id[]; skills?: [Id[]?, Id[]?]; mods?: [Mod[]?, Mod[]?];
}

export function partyOf(a: CallingId, b: CallingId, o: PartyOpts = {}): PartySnapshot {
  const level = o.level ?? 8;
  const hero = (calling: CallingId, i: 0 | 1): PartySnapshot['heroes'][number] => {
    const def = index.calling(calling);
    const traits: Record<TraitId, number> = { brawn: 0, finesse: 0, wits: 0, heart: 0 };
    traits[def.keyTrait] = 2;
    traits[def.secondTrait] = 1;
    const skillIds = o.skills?.[i] ?? def.loadoutPriority.slice(0, 4);
    const base = fixtures.party.heroes[i]!.build;
    const build = { ...base, calling, traits, skillIds, knownSkillIds: skillIds.slice() };
    const stats = deriveStats(build, level, [], [], index);
    if (o.mods?.[i]) stats.mods = [...(stats.mods ?? []), ...o.mods[i]];
    return { uid: i ? 'b' : 'a', build, stats };
  };
  return { level, tether: o.tether ?? 0, tuning: o.tuning ?? 'standard', buffs: o.buffs ?? [], heroes: [hero(a, 0), hero(b, 1)] };
}

export const encounterOf = (foes: Id[], level = 8, snarl?: Id): EncounterDef => ({
  id: 'fx-made-up', level, foes, ...(snarl !== undefined && { snarl }), band: { settledPct: [0, 100], rounds: [1, 30] },
});

export function fight(foes: Id[], o: PartyOpts & { pair?: readonly [CallingId, CallingId]; seed?: string; snarl?: Id; foeLevel?: number; conditions?: Id[] } = {}, c = index): BattleState {
  const [a, b] = o.pair ?? ['breakwater', 'whipcord'];
  return startBattle(encounterOf(foes, o.foeLevel ?? o.level ?? 8, o.snarl), partyOf(a, b, o), c, o.seed ?? 'seed', { conditionIds: o.conditions ?? [] });
}

export const at = (s: BattleState, uid: string): Unit => s.units.find((u) => u.uid === uid)!;
export const guard = (uid: string): Action => ({ use: 'guard', targets: [uid] });
export const act = (use: Id, ...targets: string[]): Action => ({ use, targets });

export function play(s: BattleState, a: Action | undefined, b: Action | undefined, seed = 'seed', c = index): { state: BattleState; events: BattleEvent[] } {
  return resolveRound(s, { ...(a && { a }), ...(b && { b }) }, c, seed);
}
export const ofKind = <K extends BattleEvent['t']>(events: readonly BattleEvent[], t: K): Extract<BattleEvent, { t: K }>[] =>
  events.filter((e): e is Extract<BattleEvent, { t: K }> => e.t === t);

/** A change to one unit (or more) of a state, for setting up a scene. */
export function tweak(s: BattleState, change: (s: BattleState) => void): BattleState {
  const out = structuredClone(s);
  change(out);
  return out;
}

export function freeze<T>(x: T): T {
  if (typeof x === 'object' && x !== null && !Object.isFrozen(x)) {
    Object.freeze(x);
    for (const v of Object.values(x)) freeze(v);
  }
  return x;
}

/** One legal action, drawn from everything on offer. */
export function anyAction(s: BattleState, uid: string, next: () => number, c = index): Action {
  const open = legalActions(s, uid, c).filter((o) => !o.disabled);
  const o = open[streamInt(next, open.length)];
  if (!o) return guard(uid);
  const targets = o.targetChoices[streamInt(next, Math.max(1, o.targetChoices.length))] ?? [];
  return { use: o.use, targets: targets.slice(), ...(o.splice && { splice: o.splice }) };
}

/** A pair of legal plans; now and then both halves of a Splice. */
export function anyPlans(s: BattleState, next: () => number, c = index): Record<string, Action> {
  const a = anyAction(s, 'a', next, c);
  const b = anyAction(s, 'b', next, c);
  const half = [a, b].find((x) => x.use === 'splice');
  if (half) {
    for (const [uid, x] of [['a', a], ['b', b]] as const) {
      if (x === half) continue;
      const other = legalActions(s, uid, c).find((o) => o.use === 'splice' && !o.disabled && o.splice !== half.splice);
      if (other) Object.assign(x, { use: 'splice', splice: other.splice, targets: (other.targetChoices[0] ?? []).slice() });
    }
  }
  return { a, b };
}

const FOES: readonly Id[] = [
  'fx-thread', 'fx-heap', 'fx-wisp', 'fx-grudge', 'fx-loop', 'fx-sock', 'fx-murmur', 'fx-gloom', 'fx-limpet', 'fx-later', 'fx-rerun', 'fx-ticker',
];
const CONDITIONS: readonly Id[] = [
  'fx-slack-water', 'fx-sunday', 'fx-damp', 'fx-short-notes', 'fx-good-company', 'fx-head-start', 'fx-steeper', 'fx-soft-landing', 'fx-hot-soup',
];
const MODS: readonly Mod[] = [
  { k: 'markTurns', mark: 'any', plus: 1 }, { k: 'cashBonusPct', mark: 'any', pct: 25 }, { k: 'onCash', mark: 'any', effects: [{ op: 'focus', amount: 1, to: 'self' }], perRound: 1 },
  { k: 'startFocus', n: 1 }, { k: 'startTether', n: 2 }, { k: 'startCover', power: 60 }, { k: 'startStatus', id: 'heartened', turns: 3 },
  { k: 'onGuard', to: 'partner', effects: [{ op: 'cover', power: 30, turns: 1 }] }, { k: 'afterGuardHitPct', pct: 25 }, { k: 'rallyPct', pct: 45 }, { k: 'lastStand' },
  { k: 'speedUp', from: 'slow', to: 'steady', uses: 1 }, { k: 'untiePlus', n: 1 }, { k: 'spliceCost', minus: 1, uses: 1 }, { k: 'noWeather' },
  { k: 'steadyPct', pct: 20 }, { k: 'firstHitPct', pct: 30 }, { k: 'startCoverPct', pct: 10 },
];

/** A random fight: any pair, level, tuning, crowd, condition and a few mods. */
export function anyFight(seed: string, c = index): { state: BattleState; seed: string; next: () => number } {
  const next = stream(seed, 'fight');
  const pick = <T>(xs: readonly T[]): T => xs[streamInt(next, xs.length)]!;
  const snarl = streamInt(next, 5) === 0;
  const foes = Array.from({ length: snarl ? streamInt(next, 3) : 1 + streamInt(next, 3) }, () => pick(FOES));
  const skillsOf = (id: CallingId): Id[] => {
    const own = index.calling(id).loadoutPriority;
    return id === 'breakwater' && streamInt(next, 3) === 0 ? [...own.slice(0, 3), 'fx-long-haul'] : id === 'whipcord' && streamInt(next, 3) === 0 ? [...own.slice(0, 3), 'fx-loosen'] : own.slice(0, 4);
  };
  const pair = pick(PAIRS);
  const state = fight(foes, {
    pair, level: 1 + streamInt(next, 30), tuning: pick(['gentler', 'standard', 'knottier'] as const), tether: streamInt(next, 6), seed,
    skills: [skillsOf(pair[0]), skillsOf(pair[1])], mods: [[pick(MODS), pick(MODS)], [pick(MODS)]],
    conditions: streamInt(next, 2) ? [pick(CONDITIONS)] : [], ...(snarl && { snarl: 'fx-muddle' }),
  }, c);
  return { state, seed, next };
}

/** Plays a fight out with Fray on both sides (or one side planning for itself through its own orders). */
export function playOut(s: BattleState, seed: string, orders: [StandingOrders, StandingOrders], c: ContentIndex = index): BattleState {
  let now = s;
  for (let i = 0; i < 60 && !now.outcome; i++) {
    const a = echoAction(now, 'a', orders[0], c, seed).action;
    const b = echoAction(now, 'b', orders[1], c, seed, { partnerAction: a }).action;
    now = resolveRound(now, { a, b }, c, seed).state;
  }
  return now;
}
