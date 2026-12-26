// What a fight leaves behind: the tally of each exchange, and what the finished run is worth.
import { battleLoot } from '@/kits/rpg-engine';
import type { BattleEvent, BattleState, Bundle, ContentIndex, Id, MemberId, StatusDef } from '@/kits/rpg-engine';
import { splitRounds } from './reveal';
import { framesOf, payloadsOf, rewind } from './rewind';
import { spliceId } from './splice';
import type { ExchangeTally, FightDoc } from './types';
import { callingOf, foesOf, unit } from './units';

const isHero = (uid: string): uid is 'a' | 'b' => uid === 'a' || uid === 'b';

/** Reads only what is stored, never what this phone remembers, so both phones write the very same words. */
export function tallyOf(events: readonly BattleEvent[], end: BattleState, c: ContentIndex): ExchangeTally {
  const start = rewind(end, events);
  const frames = framesOf(start, events, c);
  const payloads = payloadsOf(end, c);
  const rounds = splitRounds(events);
  const count = (test: (e: BattleEvent) => boolean): number => events.filter(test).length;
  const t: ExchangeTally = {
    rounds: rounds.length, splices: [], cashes: count((e) => e.t === 'mark' && e.op === 'cash'), unties: count((e) => e.t === 'knot' && e.op === 'untie'),
    staggers: count((e) => e.t === 'stagger'), rallies: count((e) => e.t === 'rally'), guards: count((e) => e.t === 'act' && isHero(e.uid) && e.use === 'guard'),
    assists: [], landed: 0, landedTied: 0, landedBare: 0, frazzled: 0, ignored: 0, best: 0,
  };
  const sitting = { a: 0, b: 0 };
  for (const { events: list, at } of rounds) {
    const guarded = list.some((e) => e.t === 'act' && isHero(e.uid) && e.use === 'guard');
    list.forEach((e, k) => {
      const before = at + k > 0 ? frames[at + k - 1]! : start;
      if (e.t === 'act' && !isHero(e.uid) && payloads.has(e.use) && unit(end, e.uid)?.kind === 'snarl') {
        t.landed += 1;
        if (before.knots.some((x) => x.src === e.uid && !x.untied)) t.landedTied += 1;
        if (!guarded) t.landedBare += 1;
      }
      if (e.t === 'act' && isHero(e.uid)) {
        if (e.assist) t.assists.push(e.use);
        const memberId = unit(end, e.uid)?.memberId;
        if (e.byRule !== undefined && memberId) t.fray = { for: memberId, rule: e.byRule + 1, skill: e.use };
      }
      if (e.t === 'splice' && isHero(e.opener) && isHero(e.finisher)) {
        const [open, finish] = [callingOf(end, e.opener), callingOf(end, e.finisher)];
        if (open && finish) t.splices.push(spliceId(open, finish));
      }
      if (e.t === 'hit' && isHero(e.src) && !isHero(e.dst)) {
        t.best = Math.max(t.best, e.amount);
        if (e.note === 'no-grip') t.ignored += 1;
      }
      if (e.t === 'away') t.ignored += 1;
      if (e.t === 'status' && e.op === 'add' && isHero(e.dst) && c.get<StatusDef>('status', e.id)?.special === 'repeat-last') t.ignored += 1;
    });
    const after = frames[at + list.length - 1] ?? start;
    for (const seat of ['a', 'b'] as const) {
      sitting[seat] = unit(after, seat)?.frazzled ? sitting[seat] + 1 : 0;
      t.frazzled = Math.max(t.frazzled, sitting[seat]);
    }
  }
  return t;
}

export const exchangeKey = (from: number): `x${number}` => `x${from}`;
export const newSpliceKey = (id: Id): `f_${string}` => `f_${id}`;
/** Every exchange of a fight in order; the one in hand counts even when its document is still on the way. */
export function talliesOf(doc: FightDoc | undefined, inHand?: { from: number; tally: ExchangeTally }): ExchangeTally[] {
  const all = new Map<number, ExchangeTally>();
  for (const [k, v] of Object.entries(doc ?? {})) if (/^x\d+$/.test(k)) all.set(Number(k.slice(1)), v as ExchangeTally);
  if (inHand) all.set(inHand.from, inHand.tally);
  return [...all].sort((x, y) => x[0] - y[0]).map(([, t]) => t);
}
export function sumTallies(list: readonly ExchangeTally[]): ExchangeTally {
  const sum = (k: 'rounds' | 'cashes' | 'unties' | 'staggers' | 'rallies' | 'guards' | 'landed' | 'landedTied' | 'landedBare' | 'ignored'): number =>
    list.reduce((n, t) => n + t[k], 0);
  let run = 0;
  let longest = 0;
  for (const t of list) {
    // sitting through a whole exchange goes on into the next one
    const through = t.rounds > 0 && t.frazzled === t.rounds;
    longest = Math.max(longest, through ? run + t.frazzled : t.frazzled);
    run = through ? run + t.frazzled : 0;
  }
  const fray = list.findLast((t) => t.fray)?.fray;
  return {
    rounds: sum('rounds'), splices: list.flatMap((t) => t.splices), cashes: sum('cashes'), unties: sum('unties'), staggers: sum('staggers'),
    rallies: sum('rallies'), guards: sum('guards'), assists: list.flatMap((t) => t.assists), landed: sum('landed'), landedTied: sum('landedTied'),
    landedBare: sum('landedBare'), frazzled: longest, ignored: sum('ignored'), best: Math.max(0, ...list.map((t) => t.best)), ...(fray && { fray }),
  };
}

export const settledIds = (s: BattleState): Id[] => [...new Set(s.units.filter((u) => u.kind === 'looseEnd' && u.settled).map((u) => u.defId))];
/** From the stored state alone. XP is left to the kit, which knows about playing together. */
export function bundleFor(defId: Id, state: BattleState, c: ContentIndex): Bundle {
  if (state.outcome !== 'settled') return {};
  return { loot: battleLoot(c.encounter(defId), state, c), codex: settledIds(state).map((id) => ({ kind: 'looseEnd', id })) };
}
/** Percent of all the Tangle that is still there. */
export function tangleLeft(s: BattleState): number {
  const foes = foesOf(s).filter((u) => !u.away);
  const max = foes.reduce((n, u) => n + u.maxHp, 0);
  return max ? Math.ceil((foes.reduce((n, u) => n + (u.settled ? 0 : Math.max(0, u.hp)), 0) * 100) / max) : 0;
}
export function yarnFor(state: BattleState, sum: ExchangeTally): Record<string, string | number> {
  const splice = sum.splices.at(-1);
  return {
    rounds: state.round, best: Math.round(sum.best), tally: `c${sum.cashes}u${sum.unties}`,
    ...(state.outcome === 'settled' ? splice && { splice } : { closest: tangleLeft(state) }),
  };
}
export const memberOf = (s: BattleState, seat: 'a' | 'b'): MemberId | undefined => unit(s, seat)?.memberId;
