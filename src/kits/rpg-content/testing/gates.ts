import { generateExpedition, resolveRound, startBattle, validateMap } from '@/kits/rpg-engine';
import type { CallingId, ChapterDef, ContentIndex, EncounterDef, Id, LooseEndDef, PartySnapshot, RegionDef } from '@/kits/rpg-engine';
import { DEFAULT_BANDS } from '../define';
import { CORE_IDS } from '../ids';
import { gateParty, plan, type PolicyOptions } from './policy';

type Pair = readonly [CallingId, CallingId];
const C = CORE_IDS.callings as readonly CallingId[];
/** The 15 mixed pairs, then the 6 mirrors. Battle `i` is played by pair `i mod 21`. */
export const PAIRS: readonly Pair[] = [...C.flatMap((a, i) => C.slice(i + 1).map((b): Pair => [a, b])), ...C.map((a): Pair => [a, a])];

export interface Played { settled: boolean; rounds: number; frazzled: boolean }
const GUARD_ROUND = 40;
export function playOut(index: ContentIndex, def: EncounterDef, party: PartySnapshot, seedKey: string, o?: PolicyOptions): Played {
  let s = startBattle(def, party, index, seedKey);
  let rounds = 0;
  let frazzled = false;
  while (!s.outcome) {
    if (++rounds > GUARD_ROUND) throw new Error(`${def.id}: still going at round ${GUARD_ROUND} (${seedKey})`);
    const next = resolveRound(s, plan(s, index, o), index, seedKey);
    frazzled ||= next.events.some((e) => e.t === 'frazzle');
    s = next.state;
  }
  return { settled: s.outcome === 'settled', rounds, frazzled };
}

const pctOf = (n: number, of: number) => (of ? Math.floor((n * 100) / of) : 0);
const at = (sorted: number[], pct: number) => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length * pct) / 100))] ?? 0;
const mean = (runs: Played[]) => runs.reduce((n, r) => n + r.rounds, 0) / Math.max(1, runs.length);

export interface BalanceRow {
  encounterId: Id; settledPct: number; medianRounds: number; ok: boolean; p10Rounds: number; p90Rounds: number; frazzlePct: number; worstPair: string; worstPairSettledPct: number;
}
function runs(index: ContentIndex, def: EncounterDef, seeds: number, o?: PolicyOptions): Played[] {
  const parties = PAIRS.map(([a, b]) => gateParty(index, def.level, a, b));
  return Array.from({ length: seeds }, (_, i) => playOut(index, def, parties[i % PAIRS.length]!, `gate|${def.id}|${i}`, o));
}
function judge(def: EncounterDef, list: Played[]): BalanceRow {
  const rounds = list.map((r) => r.rounds).sort((x, y) => x - y);
  const settledPct = pctOf(list.filter((r) => r.settled).length, list.length);
  const pairs = PAIRS.map((p, k) => {
    const own = list.filter((_, i) => i % PAIRS.length === k);
    return { name: p.join(' + '), n: own.length, pct: pctOf(own.filter((r) => r.settled).length, own.length) };
  }).filter((p) => p.n);
  const worst = pairs.reduce((x, y) => (y.pct < x.pct ? y : x));
  const medianRounds = at(rounds, 50);
  const { settledPct: [floor], rounds: [lo, hi] } = def.band;
  return {
    encounterId: def.id, settledPct, medianRounds, p10Rounds: at(rounds, 10), p90Rounds: at(rounds, 90), frazzlePct: pctOf(list.filter((r) => r.frazzled).length, list.length),
    worstPair: worst.name, worstPairSettledPct: worst.pct,
    // The upper settled figure is only reported: a decent pair is expected to settle nearly everything.
    ok: settledPct >= floor && medianRounds >= lo && medianRounds <= hi + (def.snarl ? 2 : 0) && worst.pct >= floor - 15,
  };
}

/** Plays every encounter with all 21 Calling pairs. `seeds` is a multiple of 21, so every pair plays equally often. */
export function balanceGate(o: { index: ContentIndex; seeds: number; encounterIds?: Id[] }): BalanceRow[] {
  const ids = o.encounterIds ?? (o.index.all('encounter') as EncounterDef[]).map((e) => e.id);
  return ids.map((id) => {
    const def = o.index.encounter(id);
    return judge(def, runs(o.index, def, o.seeds));
  });
}

export interface CurveRow { level: number; mix: string; settledPct: number; medianRounds: number; ok: boolean; meanRounds: number; withoutMarks?: number }
const MIXES = { plain: ['plain', 'plain'], mixed: ['bruiser', 'slippery'], knotty: ['knotty', 'plain'] } as const;
/** How many rounds the mark game has to be worth, on average, from level 3 up. */
export const MARKS_WORTH = 0.5;

/** The core on its own, before any pack exists: three mixes at every level, or at the ones given. */
export function curveGate(o: { index: ContentIndex; seeds: number; levels?: readonly number[] }): CurveRow[] {
  const all = o.index.all('looseEnd') as (LooseEndDef & { deprecated?: true })[];
  // One battle at a time brings the next Loose End of the archetype, so no single family decides the figure.
  const pool = (archetype: LooseEndDef['archetype']) => all.filter((e) => e.archetype === archetype && !e.deprecated && !e.behaviors.includes('flees-unless-cornered'));
  const levels = o.levels ?? Array.from({ length: 30 }, (_, i) => i + 1);
  return levels.flatMap((level) => (Object.keys(MIXES) as (keyof typeof MIXES)[]).map((mix): CurveRow => {
    const [first, second] = MIXES[mix];
    const [xs, ys] = [pool(first), pool(second)];
    const band = DEFAULT_BANDS[mix === 'knotty' ? 'knotty' : 'untangle'];
    const parties = PAIRS.map(([a, b]) => gateParty(o.index, level, a, b));
    const play = (marks: boolean) => Array.from({ length: o.seeds }, (_, i) => {
      const def: EncounterDef = { id: `curve-${mix}-${level}`, level, foes: [xs[i % xs.length]!.id, ys[(i * 3 + 1) % ys.length]!.id], band };
      return playOut(o.index, def, parties[i % PAIRS.length]!, `gate|${def.id}|${i}`, { marks });
    });
    const list = play(true);
    const row = judge({ id: mix, level, foes: [], band }, list);
    const meanRounds = Math.round(mean(list) * 100) / 100;
    const out: CurveRow = { level, mix, settledPct: row.settledPct, medianRounds: row.medianRounds, meanRounds, ok: row.ok };
    if (mix === 'knotty' && level >= 3) {
      out.withoutMarks = Math.round(mean(play(false)) * 100) / 100;
      out.ok &&= out.withoutMarks - meanRounds >= MARKS_WORTH;
    }
    return out;
  }));
}

export interface MapRow { regionId: Id; kind: 'story' | 'far' | 'short'; valid: number; fallbacks: number; ok: boolean }
/** Draws `seeds` maps for every region and every kind of expedition it has rules for. */
export function mapGate(o: { index: ContentIndex; seeds: number }): MapRow[] {
  const chapters = o.index.all('chapter') as ChapterDef[];
  return (o.index.all('region') as RegionDef[]).flatMap((region) => {
    const own = chapters.filter((ch) => ch.regionId === region.id);
    const plans = own.flatMap((ch) => ch.expeditions.filter((e) => !e.fixedMap).map((e) => ({ chapterId: ch.id, index: e.index, kind: e.kind as MapRow['kind'], rows: e.rows })));
    if (region.rules.far) plans.push(...own.map((ch) => ({ chapterId: ch.id, index: 0, kind: 'far' as const, rows: 9 as const })));
    return (['story', 'short', 'far'] as const).flatMap((kind): MapRow[] => {
      const mine = plans.filter((p) => p.kind === kind);
      if (!mine.length) return [];
      let valid = 0;
      let fallbacks = 0;
      for (let i = 0; i < o.seeds; i++) {
        const map = generateExpedition({ seed: `gate|${region.id}|${i}`, rules: region.rules, chartLevel: 1, ...mine[i % mine.length]! }, o.index);
        if (map.fallback) fallbacks++;
        if (!validateMap(map, region.rules).length) valid++;
      }
      return [{ regionId: region.id, kind, valid, fallbacks, ok: valid === o.seeds && fallbacks === 0 }];
    });
  });
}
