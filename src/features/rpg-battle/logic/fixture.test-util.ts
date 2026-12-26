// Fights for the unit tests: the engine's own small content, and the real core with the practice chapter.
import {
  deriveStats, echoAction, fixtures, legalActions, resolveRound, startBattle,
  type Action, type BattleEvent, type BattleState, type CallingId, type ContentIndex, type HeroBuild, type PartySnapshot,
} from '@/kits/rpg-engine';
import { defaultLoadout, defaultOrders, knownSkillsAt, loadIndex } from '@/kits/rpg-content';

export const SEED = 'battle-tests';
export const realIndex = (): Promise<ContentIndex> => loadIndex(['fx0']);

export function build(c: ContentIndex, memberId: string, calling: CallingId, level: number): HeroBuild {
  return {
    memberId, name: memberId === 'm-a' ? 'Alder' : 'Birch', calling, origin: 'deckhand', temperaments: ['wry', 'gentle'],
    look: { kin: 'otter', fur: 'driftwood-gray', face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: { main: 'kelp', accent: 'sand', trim: 'coral' } },
    traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, skillIds: defaultLoadout(c, calling, level), knownSkillIds: knownSkillsAt(c, calling, level), equip: {},
  };
}

export function party(c: ContentIndex, a: CallingId, b: CallingId, level = 5, tether = 0): PartySnapshot {
  const heroes = ([['a', a], ['b', b]] as const).map(([uid, calling]) => {
    const hero = build(c, `m-${uid}`, calling, level);
    return { build: hero, uid, stats: deriveStats(hero, level, [], [], c) };
  });
  return { level, heroes, tether, tuning: 'standard', buffs: [] };
}

export const begin = (c: ContentIndex, encounterId: string, a: CallingId = 'breakwater', b: CallingId = 'whipcord', level = 5, tether = 0, seed = SEED): BattleState =>
  startBattle(c.encounter(encounterId), party(c, a, b, level, tether), c, seed, { level });

export interface Played { start: BattleState; end: BattleState; events: BattleEvent[]; from: number }

/** What Fray would do for both: a believable round for any fight. */
export function autoPlans(s: BattleState, c: ContentIndex, seed = SEED): Record<string, Action> {
  const plan = (uid: 'a' | 'b'): Action => {
    const calling = s.units.find((u) => u.uid === uid)!.calling!;
    return echoAction(s, uid, defaultOrders(c, calling, 5), c, seed).action;
  };
  const both = s.tether >= 3 && [...legalActions(s, 'a', c), ...legalActions(s, 'b', c)].filter((o) => o.use === 'splice' && !o.disabled).length === 4;
  if (!both) return { a: plan('a'), b: plan('b') };
  const foe = s.units.find((u) => u.side === 'foe' && !u.settled && !u.away)!.uid;
  return { a: { use: 'splice', splice: 'open', targets: [foe] }, b: { use: 'splice', splice: 'finish', targets: [foe] } };
}

/** One exchange of `rounds` rounds from a state. */
export function exchange(start: BattleState, c: ContentIndex, rounds = 1, seed = SEED, plans = autoPlans): Played {
  let end = start;
  const events: BattleEvent[] = [];
  for (let i = 0; i < rounds && !end.outcome; i++) {
    const next = resolveRound(end, plans(end, c, seed), c, seed);
    end = next.state;
    events.push(...next.events);
  }
  return { start, end, events, from: start.round };
}

export const smallIndex = (): ContentIndex => fixtures.index;
