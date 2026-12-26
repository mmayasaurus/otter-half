import { deriveStats, legalActions } from '@/kits/rpg-engine';
import type { Action, ActionOption, BattleState, CallingId, ContentIndex, Effect, HeroBuild, Id, ItemInstance, LooseEndDef, MarkId, PartySnapshot, SkillDef, Slot, Speed, StatId, TraitId, Unit } from '@/kits/rpg-engine';
import { defaultLoadout, knownSkillsAt } from '../helpers';

/** Trait points at a level: the suggested start (key 2, second 1), then level-ups into the key Trait until it is full. */
function traitsAt(c: ContentIndex, level: number, calling: CallingId): Record<TraitId, number> {
  const { keyTrait, secondTrait } = c.calling(calling);
  const out: Record<TraitId, number> = { brawn: 0, finesse: 0, wits: 0, heart: 0 };
  out[keyTrait] = 2;
  out[secondTrait] = 1;
  const order = [keyTrait, secondTrait, ...(Object.keys(out) as TraitId[]).filter((t) => t !== keyTrait && t !== secondTrait)];
  for (let i = 0; i < Math.floor(level / 5); i++) out[order.find((t) => out[t] < 4)!]++;
  return out;
}

export function gateHero(c: ContentIndex, level: number, calling: CallingId, seat: 'a' | 'b'): HeroBuild {
  const path = level >= 10 ? c.calling(calling).pathIds[0] : undefined;
  return {
    memberId: `gate-${seat}`, name: seat === 'a' ? 'Alder' : 'Birch', calling, origin: 'deckhand', temperaments: ['steady', 'wry'],
    look: { kin: 'river', fur: 'brown', face: 'plain', ears: 'round', tail: 'plain', palette: { main: 'kelp', accent: 'coral', trim: 'oat' } },
    traits: traitsAt(c, level, calling), skillIds: defaultLoadout(c, calling, level, path), knownSkillIds: knownSkillsAt(c, calling, level, path),
    ...(path ? { path } : {}), equip: {},
  };
}

const GEAR: readonly (readonly [Slot, Id, StatId])[] = [
  ['tool', 'it-lucky-bailer', 'power'], ['garb', 'it-reasonable-scarf', 'poise'], ['charm', 'it-spare-button', 'ward'], ['memento', 'it-good-pebble', 'poise'],
];
/** The kit a pair is expected to have at a level: Fine in every slot, a little upgraded, no traits, no Knacks. */
export function gateParty(c: ContentIndex, level: number, a: CallingId, b: CallingId): PartySnapshot {
  const gear = (seat: 'a' | 'b'): ItemInstance[] => GEAR.map(([slot, baseId, stat]) => ({
    v: 1, uid: `gate-${seat}-${slot}`, baseId, ilvl: level, rarity: 1, plus: Math.min(3, Math.floor(level / 8)) as 0 | 1 | 2 | 3,
    stat: { id: stat, value: c.tuning.rarityBase[1] + Math.floor(level / c.tuning.ilvlDiv) }, ownerId: `gate-${seat}`, foundBy: `gate-${seat}`, foundAt: 0,
  }));
  const hero = (seat: 'a' | 'b', calling: CallingId) => {
    const build = gateHero(c, level, calling, seat);
    const own = gear(seat);
    build.equip = Object.fromEntries(own.map((i, n) => [GEAR[n]![0], i.uid]));
    return { build, uid: seat, stats: deriveStats(build, level, own, [], c, gear(seat === 'a' ? 'b' : 'a')) };
  };
  return { level, heroes: [hero('a', a), hero('b', b)], tether: 0, tuning: 'standard', buffs: [] };
}

// ---- the baseline player ------------------------------------------------------------------------------------------

const FAST: Record<Speed, number> = { swift: 0, steady: 1, slow: 2 };
const flat = (effects: readonly Effect[]): Effect[] =>
  effects.flatMap((e) => [e, ...(e.op === 'cash' ? flat(e.then ?? []) : e.op === 'if' ? [...flat(e.then), ...flat(e.else ?? [])] : [])]);
const power = (s: SkillDef) => flat(s.effects).reduce((n, e) => (e.op === 'hit' ? n + e.power * (e.hits ?? 1) : n), 0);
const leaves = (s: SkillDef): MarkId[] => (s.target === 'foe' || s.target === 'allFoes' ? flat(s.effects).flatMap((e) => (e.op === 'mark' ? [e.mark] : [])) : []);
const cashes = (s: SkillDef): MarkId[] => flat(s.effects).flatMap((e) => (e.op === 'cash' ? [e.mark] : []));
const unties = (s: SkillDef) => flat(s.effects).some((e) => e.op === 'untie');
const reachesMe = (s: SkillDef) =>
  flat(s.effects).some((e) => (e.op === 'steady' || e.op === 'cover') && (e.to ? e.to !== 'partner' : s.target === 'self' || s.target === 'party'));

export interface PolicyOptions { /** false leaves out rules 5 and 6, so the gate can measure what the marks are worth. */ marks?: boolean }

export function plan(s: BattleState, c: ContentIndex, o: PolicyOptions = {}): Record<string, Action> {
  const heroes = s.units.filter((u) => u.side === 'hero');
  const foes = s.units.filter((u) => u.side === 'foe' && !u.settled && !u.away && u.hp > 0);
  const out: Record<string, Action> = {};
  const [a, b] = heroes as [Unit, Unit];
  const options = new Map(heroes.map((h) => [h.uid, legalActions(s, h.uid, c).filter((x) => !x.disabled)]));
  const looped = (h: Unit) => h.statuses.some((st) => c.status(st.id).special === 'repeat-last');

  // 1. A Splice, when both stand and the Tether is there.
  if (s.round >= 2 && !a.frazzled && !b.frazzled && foes.length) {
    const open = options.get(a.uid)!.find((x) => x.splice === 'open');
    const finish = options.get(b.uid)!.find((x) => x.splice === 'finish');
    const top = foes.reduce((x, y) => (y.hp > x.hp ? y : x));
    const aim = (x: ActionOption) => (x.targetKind === 'foe' ? (x.targetChoices.find((t) => t[0] === top.uid) ?? x.targetChoices[0]!) : x.targetChoices[0]!);
    if (open && finish) return { [a.uid]: { use: 'splice', splice: 'open', targets: aim(open) }, [b.uid]: { use: 'splice', splice: 'finish', targets: aim(finish) } };
  }
  /** What the hero before me leaves this round, and how soon. */
  let coming: { marks: MarkId[]; targets: string[]; at: number } | undefined;
  const taken = new Set<string>();
  for (const [seat, me] of heroes.entries()) {
    const partner = heroes[1 - seat]!;
    const mine = options.get(me.uid)!;
    const act = (): Action => {
      const again = looped(me) ? mine.find((x) => x.use !== 'guard') : undefined;
      if (again) return { use: again.use, targets: aimAt(again) };
      if (partner.frazzled && mine.some((x) => x.use === 'rally')) return { use: 'rally', targets: [partner.uid] };
      return protect() ?? untie() ?? (o.marks === false ? undefined : (cashIn() ?? setUp())) ?? spend() ?? basic();
    };
    const skills = mine.flatMap((x) => {
      const def = c.get<SkillDef>('skill', x.use);
      return def ? [{ x, def }] : [];
    }).sort((x, y) => power(y.def) - power(x.def));
    type Pick = (typeof skills)[number];
    // Something about to wander off is everybody's business until it is cornered.
    const runaway = s.round <= 3 ? foes.find((f) => !f.mem.cornered && f.kind === 'looseEnd' && c.get<LooseEndDef>('looseEnd', f.defId)?.behaviors.includes('flees-unless-cornered')) : undefined;
    const choicesOf = (x: ActionOption): Unit[] => x.targetChoices.flatMap((t) => foes.filter((f) => f.uid === t[0]));
    const least = (list: Unit[]): Unit | undefined => list.reduce<Unit | undefined>((m, f) => (!m || f.hp < m.hp ? f : m), undefined);
    const aimAt = (x: ActionOption, want?: Unit): string[] => {
      if (x.targetKind !== 'foe') return x.targetChoices[0] ?? [];
      const can = choicesOf(x);
      const f = [want, runaway].find((u) => u && can.includes(u)) ?? least(can);
      return f ? [f.uid] : (x.targetChoices[0] ?? []);
    };
    const go = ({ x }: { x: ActionOption }, want?: Unit): Action => ({ use: x.use, targets: aimAt(x, want) });

    const protect = (): Action | undefined => {
      if (me.hp * 100 >= me.maxHp * 35 || me.mem.rested) return undefined;
      const tool = c.calling(me.calling!).protectSkillId;
      const last = me.mem.lastUse ? c.get<SkillDef>('skill', me.mem.lastUse) : undefined;
      if (last && (last.id === tool || reachesMe(last))) return undefined;
      const best = skills.find((k) => k.def.id === tool) ?? (me.level >= 3 ? skills.find((k) => reachesMe(k.def)) : undefined);
      if (best) return go(best);
      return mine.some((x) => x.use === 'guard') ? { use: 'guard', targets: [me.uid] } : undefined;
    };
    const untie = (): Action | undefined => {
      const open = s.knots.filter((k) => !k.untied && !taken.has(k.id) && (!k.by || k.by === 'either' || k.by === (seat ? 'b' : 'a')));
      for (const k of open) {
        const src = foes.find((f) => f.uid === k.src);
        const helps = (p: Pick) => unties(p.def) || leaves(p.def).some((m) => k.need === 'any' || m === k.need);
        const pick = src && skills.find((p) => helps(p) && (p.x.targetKind === 'allFoes' || choicesOf(p.x).includes(src)));
        if (!pick) continue;
        taken.add(k.id);
        return go(pick, src);
      }
      return undefined;
    };
    const mirror = me.calling === partner.calling;
    const cashIn = (): Action | undefined => {
      const list = skills.filter((p) => cashes(p.def).length);
      const can = (p: Pick, m: MarkId, byPartner: boolean) => cashes(p.def).includes(m) || (mirror && byPartner);
      for (const p of list) {
        const reach = p.x.targetKind === 'allFoes' ? foes : choicesOf(p.x);
        const ready = reach.filter((f) => f.marks.some((m) => can(p, m.id, m.by === partner.uid)));
        const soon = coming && coming.at <= FAST[p.x.speed] && coming.marks.some((m) => can(p, m, true)) ? reach.filter((f) => coming!.targets.includes(f.uid)) : [];
        const f = least(ready) ?? least(soon);
        if (f && (!runaway || f === runaway || p.x.targetKind === 'allFoes')) return go(p, f);
      }
      return undefined;
    };
    const setUp = (): Action | undefined => {
      const wanted = (m: MarkId) => mirror || c.calling(partner.calling!).cashes.includes(m);
      for (const p of skills) {
        const marks = leaves(p.def).filter(wanted);
        if (!marks.length) continue;
        const bare = (f: Unit) => marks.some((m) => !f.marks.some((x) => x.id === m));
        if (p.x.targetKind === 'allFoes') {
          if (foes.some(bare)) return go(p);
          continue;
        }
        const f = runaway && choicesOf(p.x).includes(runaway) ? runaway : least(choicesOf(p.x));
        if (f && bare(f)) return go(p, f);
      }
      return undefined;
    };
    const spend = (): Action | undefined => {
      const p = skills.find((k) => power(k.def) > 0);
      return p && go(p);
    };
    const basic = (): Action => {
      const x = mine.find((k) => k.use === 'basic');
      return x ? go({ x }) : { use: 'guard', targets: [me.uid] };
    };

    const chosen = act();
    out[me.uid] = chosen;
    const def = c.get<SkillDef>('skill', chosen.use);
    const speed = mine.find((x) => x.use === chosen.use)?.speed;
    if (def && speed && leaves(def).length) coming = { marks: leaves(def), targets: chosen.targets, at: FAST[speed] };
  }
  return out;
}

/** One round for both heroes, played by a decent but not perfect pair (spec 4.12). It rolls nothing, so the key is unused. */
export function baselinePlans(s: BattleState, c: ContentIndex, _seedKey: string): Record<string, Action> {
  return plan(s, c);
}
