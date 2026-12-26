import type { BattleState, ConditionDef, ConditionRule, ContentIndex, EncounterDef, Id, LooseEndDef, Mod, PartySnapshot, SnarlDef, StatId, Unit } from '../types';
import { ARCHETYPE, FOCUS_MAX, FOREVER, LEVEL_CAP, RULES, TETHER_MAX, TUNING } from '../constants';
import { perksToMods } from '../progress';
import { arr, byCode, clamp, clone, int, pct, sum } from '../util';
import { addStatus, setWeather } from './effects';
import { phaseOf, showWindUp } from './foes';
import { behaves, foes, heroes, makeCtx, modsOf } from './state';

function conditionsFor(def: EncounterDef, party: PartySnapshot, c: ContentIndex, extra: readonly Id[]): ConditionDef[] {
  const ids: Id[] = [];
  for (const id of [...arr(party.buffs), ...extra]) if (!ids.includes(id)) ids.push(id);
  return ids
    .map((id) => c.get<ConditionDef>('condition', id))
    .filter((d): d is ConditionDef => d !== undefined && d.scope !== 'check' && !(d.notInSnarl && def.snarl !== undefined));
}

/** Tangle and power of a Loose End or Snarl at a level (spec 4.5). */
export function foeNumbers(
  level: number, kind: keyof typeof ARCHETYPE, tuning: PartySnapshot['tuning'], o?: { tanglePct?: number; powerPct?: number; scale?: SnarlDef['scale'] },
): { tangle: number; power: number; ward: number } {
  const shape = ARCHETYPE[kind] ?? ARCHETYPE.plain;
  const tune = TUNING[tuning] ?? TUNING.standard;
  const ward = 8 + 2 * level;
  const heroHit = Math.floor(((10 + 3 * level) * 100) / (100 + ward));
  const steps = (base: number, ...pcts: number[]): number => Math.max(1, pcts.reduce((n, p) => pct(n, Math.max(1, p)), base));
  return {
    tangle: steps(Math.floor((35 * heroHit) / 10), shape.tanglePct, tune.tanglePct, 100 + int(o?.tanglePct), o?.scale?.tanglePct ?? 100),
    power: steps(8 + 3 * level, shape.powerPct, tune.foePowerPct, 100 + int(o?.powerPct), o?.scale?.hitPct ?? 100),
    ward,
  };
}

export function startBattle(
  def: EncounterDef, party: PartySnapshot, c: ContentIndex, seedKey: string, o?: { level?: number; conditionIds?: Id[] },
): BattleState {
  const conditions = conditionsFor(def, party, c, arr(o?.conditionIds));
  const rules: ConditionRule[] = conditions.flatMap((d) => arr(d.rules));
  const shared: Mod[] = conditions.flatMap((d) => [...perksToMods(d.perks ?? {}), ...arr(d.mods)]);
  const up = party.tuning !== 'gentler' && rules.some((r) => r.k === 'foeLevel') ? 1 : 0;
  const level = clamp(int(o?.level ?? def.level, 1) + up, 1, LEVEL_CAP);

  const units: Unit[] = arr(party.heroes).slice().sort((a, b) => byCode(a.uid, b.uid)).map(({ build, stats, uid }) => {
    const mods = [...arr(stats.mods), ...shared];
    const grown = (stat: StatId, value: number): number =>
      Math.max(1, pct(value, Math.max(1, 100 + sum(shared, (m) => (m.k === 'statPct' && m.stat === stat ? int(m.pct) : 0)))));
    const maxHp = grown('poise', stats.maxPoise);
    const kept = mods.filter((m) => m.k !== 'statPct');
    const u: Unit = {
      uid, side: 'hero', defId: build.calling, level: int(party.level, 1), hp: maxHp, maxHp, cover: 0, focus: 0, marks: [], statuses: [],
      kind: 'hero', power: grown('power', stats.power), ward: grown('ward', stats.ward), memberId: build.memberId, calling: build.calling,
      skillIds: arr(build.skillIds).slice(0, 4), mem: {},
    };
    if (kept.length) u.mods = clone(kept);
    return u;
  });

  const tanglePct = sum(conditions, (d) => int(d.foePct?.tangle));
  const powerPct = sum(conditions, (d) => int(d.foePct?.power));
  const foe = (uid: string, defId: Id, kind: 'snarl' | 'looseEnd', shape: keyof typeof ARCHETYPE, scale?: SnarlDef['scale']): Unit => {
    const n = foeNumbers(level, shape, party.tuning, { tanglePct, powerPct, ...(scale && { scale }) });
    return {
      uid, side: 'foe', defId, level, hp: n.tangle, maxHp: n.tangle, cover: 0, focus: RULES.startFocus, marks: [], statuses: [],
      kind, power: n.power, ward: n.ward, mem: {},
    };
  };
  const snarl = def.snarl === undefined ? undefined : c.get<SnarlDef>('snarl', def.snarl);
  if (snarl) units.push(foe('s0', snarl.id, 'snarl', 'snarl', snarl.scale));
  arr(def.foes)
    .flatMap((id) => c.get<LooseEndDef>('looseEnd', id) ?? [])
    .forEach((d, i) => units.push(foe('f' + i, d.id, 'looseEnd', d.archetype)));

  const knotty = arr(def.foes).some((id) => c.get<LooseEndDef>('looseEnd', id)?.archetype === 'knotty');
  const first: BattleState = {
    round: 1, units, tether: 0, knots: [], flags: [], encId: def.id, tuning: party.tuning,
    softCap: snarl ? RULES.softCap.snarl : knotty ? RULES.softCap.knotty : RULES.softCap.untangle,
  };
  if (rules.length) first.rules = clone(rules);
  const softer = conditions.filter((d) => d.foeHitPct !== undefined);
  if (softer.length) first.foeHitPct = softer.reduce((n, d) => pct(n, int(d.foeHitPct, 100)), 100);

  // From here on the opening is played through the same helpers a round uses; its events are not kept.
  const ctx = makeCtx(first, c, seedKey);
  const { s } = ctx;
  const starts = rules.filter((r): r is Extract<ConditionRule, { k: 'start' }> => r.k === 'start');
  let extraTether = 0;
  for (const h of heroes(s)) {
    const plus = sum(modsOf(h, 'startFocus'), ({ mod }) => int(mod.n)) + sum(starts, (r) => int(r.focus));
    h.focus = clamp(RULES.startFocus + plus, 0, FOCUS_MAX);
    for (const { mod } of modsOf(h, 'startTether')) extraTether = Math.max(extraTether, int(mod.n));
    const cover = Math.max(
      0, ...modsOf(h, 'startCover').map(({ mod }) => pct(int(mod.power), h.power)),
      pct(h.maxHp, sum(modsOf(h, 'startCoverPct'), ({ mod }) => int(mod.pct))),
    );
    if (cover > 0) {
      h.cover = cover;
      h.coverTurns = FOREVER;
    }
    for (const { mod } of modsOf(h, 'startStatus')) addStatus(ctx, h, mod.id, mod.turns, h.uid);
  }
  s.tether = clamp(int(party.tether) + extraTether + sum(starts, (r) => int(r.tether)), 0, TETHER_MAX);
  for (const d of conditions) if (d.weather !== undefined) setWeather(ctx, d.weather, FOREVER, { base: true });
  for (const f of foes(s)) {
    if (!behaves(c, f, 'fuse')) continue;
    f.mem.fuse = RULES.fuse;
    s.knots.push({ id: f.uid + 'k0', need: 'any', by: 'either', untied: false, src: f.uid });
  }
  if (snarl) {
    s.phase = 0;
    s.nextWindAt = Math.max(1, int(phaseOf(ctx)?.knots.firstAt, 2));
    showWindUp(ctx);
  }
  if (!foes(s).length) s.outcome = 'settled';
  return s;
}
