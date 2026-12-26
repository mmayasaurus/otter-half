// "Watch Fray try it": three practice untanglings against real Loose Ends, with nothing written down anywhere. Pure.
import { echoAction, logLine, resolveRound, startBattle } from '@/kits/rpg-engine';
import type { BattleEvent, ContentIndex, PartySnapshot, StandingOrders } from '@/kits/rpg-engine';
import { bandFor, TRY_SETS } from './content/try-sets';

export const TRY_ROUNDS = 12;

export interface TryLine {
  text: string;
  /** This line is the start of one of my moves. */
  mine?: { why: 'rule'; rule: number } | { why: 'stance' } | { why: 'splice' };
}
export interface TryRound { n: number; lines: TryLine[] }
export interface TryResult { title: string; outcome: 'settled' | 'regroup' | 'long'; rounds: TryRound[] }
export interface TryReport {
  fights: TryResult[];
  /** How often each rule was used, counted from the lines above. */
  tally: number[];
  settled: number;
}

export interface TryInput {
  index: ContentIndex; party: PartySnapshot; myUid: string; orders: StandingOrders; partnerOrders: StandingOrders;
  seed: string; press: number; names: Record<string, string>;
}

export function tryOrders(o: TryInput): TryReport {
  const { index, myUid, orders, partnerOrders, names } = o;
  const party: PartySnapshot = { ...o.party, tether: 0, buffs: [] };
  const otherUid = party.heroes.find((h) => h.uid !== myUid)?.uid;
  const fights = TRY_SETS[bandFor(party.level)]!.map(({ def, title }, i): TryResult => {
    const key = `${o.seed}|try|${o.press}|${i}`;
    let s = startBattle(def, party, index, key, { level: party.level });
    const rounds: TryRound[] = [];
    for (let r = 0; r < TRY_ROUNDS && !s.outcome; r++) {
      const p = otherUid ? echoAction(s, otherUid, partnerOrders, index, key) : undefined;
      const m = echoAction(s, myUid, orders, index, key, p ? { partnerAction: p.action } : undefined);
      const plans = { [myUid]: m.action, ...(p && otherUid ? { [otherUid]: p.action } : {}) };
      const out = resolveRound(s, plans, index, key);
      const say = (e: BattleEvent): TryLine => {
        const text = logLine(e, out.state, index, names);
        if (e.t !== 'act' || e.uid !== myUid) return { text };
        if (e.byRule !== undefined) return { text, mine: { why: 'rule', rule: e.byRule } };
        return { text, mine: { why: m.why === 'splice' ? 'splice' : 'stance' } };
      };
      rounds.push({ n: s.round, lines: out.events.filter((e) => e.t !== 'round').map(say) });
      s = out.state;
    }
    return { title, rounds, outcome: s.outcome === 'settled' ? 'settled' : s.outcome ? 'regroup' : 'long' };
  });
  const tally = orders.rules.map((_, i) =>
    fights.reduce((n, f) => n + f.rounds.reduce((k, r) => k + r.lines.filter((l) => l.mine?.why === 'rule' && l.mine.rule === i).length, 0), 0));
  return { fights, tally, settled: fights.filter((f) => f.outcome === 'settled').length };
}
