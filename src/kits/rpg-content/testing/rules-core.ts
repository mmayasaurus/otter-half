import { POWER_BUDGET, validateOrders } from '@/kits/rpg-engine';
import type { CallingDef, CallingId, ChapterPack, ContentIndex, CorePack, Effect, ItemBaseDef, LooseEndDef, LootTableDef, MarkId, SkillDef } from '@/kits/rpg-engine';
import { CORE_IDS } from '../ids';
import type { Walk } from './schema';
import { gateHero } from './policy';

const SCHEDULE = [1, 1, 1, 3, 5, 7, 9, 11];
const PATH_SCHEDULE = [10, 20];

/** Every effect, with the ones nested in `cash.then` and `if`. */
export function flat(effects: readonly Effect[] | undefined): Effect[] {
  return (effects ?? []).flatMap((e) => [e, ...(e.op === 'cash' ? flat(e.then) : e.op === 'if' ? [...flat(e.then), ...flat(e.else)] : [])]);
}
const marksOf = (effects: readonly Effect[]): MarkId[] => flat(effects).flatMap((e) => (e.op === 'mark' ? [e.mark] : []));
const cashesOf = (effects: readonly Effect[]): MarkId[] => flat(effects).flatMap((e) => (e.op === 'cash' ? [e.mark] : []));
const live = <T extends object>(list: readonly T[]): T[] => list.filter((d) => !(d as { deprecated?: true }).deprecated);
const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export function skillRules(w: Walk, core: CorePack): void {
  const skills = live(core.skills);
  for (const c of core.callings) {
    const at = `core.callings.${c.id}`;
    const mine = skills.filter((s) => s.calling === c.id);
    const base = mine.filter((s) => !s.path);
    if (!same(base.map((s) => s.unlock).sort((x, y) => x - y), SCHEDULE)) w.add(at, 'skill.schedule', `base skills unlock at ${base.map((s) => s.unlock).join(', ')}`);
    for (const path of c.pathIds) {
      const own = mine.filter((s) => s.path === path).map((s) => s.unlock).sort((x, y) => x - y);
      if (!same(own, PATH_SCHEDULE)) w.add(at, 'skill.schedule', `Path "${path}" unlocks at ${own.join(', ') || 'nothing'}`);
    }
    if (!same(c.paths.map((p) => p.id), c.pathIds)) w.add(at, 'skill.schedule', 'paths and pathIds differ');
    const missing = [
      ...c.applies.filter((m) => !base.some((s) => marksOf(s.effects).includes(m))),
      ...c.cashes.filter((m) => !base.some((s) => cashesOf(s.effects).includes(m))),
    ];
    if (missing.length) w.add(at, 'skill.matrix', `no base skill leaves or cashes ${missing.join(', ')}`);
    if (!same([...c.loadoutPriority].sort(), mine.map((s) => s.id).sort())) w.add(`${at}.loadoutPriority`, 'skill.priority', `does not list each of the ${mine.length} skills once`);
  }
  for (const s of skills) {
    const at = `core.skills.${s.id}`;
    const c = core.callings.find((x) => x.id === s.calling);
    if (!c) continue;
    pairs(w, at, c, s.effects);
    const learnable = s.path ? c.pathIds.includes(s.path) && PATH_SCHEDULE.includes(s.unlock) : SCHEDULE.includes(s.unlock);
    if (!learnable) w.add(at, 'skill.orphan', `nobody ever learns it (level ${s.unlock}${s.path ? `, Path "${s.path}"` : ''})`);
    budget(w, at, s);
  }
  for (const h of core.spliceHalves) {
    const c = core.callings.find((x) => x.id === h.calling);
    if (c) pairs(w, `core.spliceHalves.${h.id}`, c, h.effects);
  }
}
function pairs(w: Walk, at: string, c: CallingDef, effects: readonly Effect[]): void {
  for (const m of marksOf(effects)) if (!c.applies.includes(m)) w.add(at, 'skill.matrix', `a ${c.name} does not leave ${m}`);
  for (const m of cashesOf(effects)) if (!c.cashes.includes(m)) w.add(at, 'skill.matrix', `a ${c.name} does not cash ${m}`);
}

const SLACK = 20;
function budget(w: Walk, at: string, s: SkillDef): void {
  const add = (message: string) => w.add(at, 'skill.budget', message);
  if (s.cost < 1 || s.cost > 3) return add(`cost ${s.cost} is outside 1 to 3`);
  const row = POWER_BUDGET[s.cost];
  const all = flat(s.effects);
  const cap = (power: number, limit: number, what: string) => { if (power > limit + SLACK) add(`${what} ${power} is over ${limit} for ${s.cost} Focus`); };
  // Both branches of an `if` never happen at once, so a skill is held to the larger one.
  const total = (list: readonly Effect[]): number => list.reduce((n, e) =>
    n + (e.op === 'hit' ? e.power * (e.hits ?? 1) : e.op === 'if' ? Math.max(total(e.then), total(e.else ?? [])) : e.op === 'cash' ? total(e.then ?? []) : 0), 0);
  const hit = total(s.effects);
  const kind = s.target === 'allFoes' ? 'all' : cashesOf(s.effects).length ? 'cash' : marksOf(s.effects).length ? 'marked' : 'single';
  if (hit) cap(hit, row[kind], `${kind} hit`);
  for (const e of all) {
    if (e.op === 'mark' && (e.turns < 1 || e.turns > 3)) add(`${e.mark} lasts ${e.turns} rounds`);
    if (e.op === 'cash' && e.bonusPct !== 50) add(`a cash-in is worth 50 percent, not ${e.bonusPct}`);
    if (e.op !== 'steady' && e.op !== 'cover') continue;
    const both = (e.to ?? s.target) === 'party';
    cap(e.power, row[e.op === 'steady' ? (both ? 'steadyBoth' : 'steadyOne') : both ? 'coverBoth' : 'coverOne'], `${e.op}${both ? ' for both' : ''}`);
  }
}

/** The properties of overview 2.3, by brute force on the data itself. */
export function matrixRules(w: Walk, core: CorePack): void {
  const add = (message: string) => w.add('core.marks', 'matrix.overview', message);
  const skills = live(core.skills);
  for (const m of core.marks) {
    const by = (key: 'applies' | 'cashes') => core.callings.filter((c) => c[key].includes(m.id)).map((c) => c.id).sort();
    const [leave, cash] = [by('applies'), by('cashes')];
    if (leave.length !== 2 || cash.length !== 2 || leave.some((c) => cash.includes(c))) add(`${m.id} is left by ${leave.join(', ')} and cashed by ${cash.join(', ')}`);
    if (!same(leave, [...m.appliedBy].sort()) || !same(cash, [...m.cashedBy].sort())) add(`${m.id} lists other Callings than the Callings do`);
  }
  let bothWays = 0;
  core.callings.forEach((a, i) => core.callings.slice(i + 1).forEach((b) => {
    const [ab, ba] = [a.applies.some((m) => b.cashes.includes(m)), b.applies.some((m) => a.cashes.includes(m))];
    if (!ab && !ba) add(`${a.id} and ${b.id} have no link`);
    if (ab && ba) bothWays++;
    if (new Set([...a.applies, ...b.applies]).size < 3) add(`${a.id} and ${b.id} leave fewer than three marks between them`);
    const first = (c: CallingDef) => skills.filter((s) => s.calling === c.id && s.unlock === 1);
    const link = (x: CallingDef, y: CallingDef) => first(x).some((s) => marksOf(s.effects).some((m) => first(y).some((t) => cashesOf(t.effects).includes(m))));
    if (!link(a, b) && !link(b, a)) w.add('core.skills', 'skill.level-one-link', `${a.id} and ${b.id} cannot set each other up at level 1`);
  }));
  if (core.callings.length === 6 && bothWays < 9) add(`only ${bothWays} pairs link both ways`);
}

export function spliceRules(w: Walk, core: CorePack): void {
  const names = new Map<string, string>();
  const [open, finish] = [core.spliceHalves.filter((h) => h.half === 'open'), core.spliceHalves.filter((h) => h.half === 'finish')];
  for (const [list, max] of [[open, 10], [finish, 11]] as const)
    for (const h of list) if (h.nameFragment.length > max) w.add(`core.spliceHalves.${h.id}`, 'splice.names', `"${h.nameFragment}" is over ${max} characters`);
  for (const a of open) for (const b of finish) {
    const name = `${a.nameFragment} ${b.nameFragment}`;
    if (names.has(name)) w.add(`core.spliceHalves.${b.id}`, 'splice.names', `"${name}" is also ${names.get(name)!}`);
    names.set(name, `${a.id} + ${b.id}`);
  }
}

export function statusRules(w: Walk, core: CorePack): void {
  const used = new Set(w.refs.filter((r) => r.kind === 'status').map((r) => r.id));
  for (const s of live(core.statuses)) {
    const at = `core.statuses.${s.id}`;
    if (!used.has(s.id)) w.add(at, 'status.unused', 'nothing ever puts it on anybody');
    if (!(s.maxStacks >= 1)) w.add(at, 'status.bounds', `maxStacks is ${s.maxStacks}`);
    for (const key of ['powerPct', 'wardPct', 'hitTakenPct', 'hitDealtPct'] as const) {
      const n = s.mods?.[key];
      if (n !== undefined && (n < -90 || n > 300)) w.add(at, 'status.bounds', `${key} is ${n}`);
    }
  }
}

const listOf = <K extends 'looseEnds' | 'items' | 'twins' | 'lootTables' | 'recipes'>(core: CorePack, chapters: readonly ChapterPack[], key: K) =>
  [{ pack: 'core', list: core[key] }, ...chapters.map((p) => ({ pack: p.id, list: p[key] ?? [] }))] as { pack: string; list: CorePack[K] }[];

export function aiRules(w: Walk, core: CorePack, chapters: readonly ChapterPack[]): void {
  const cardsOf = (pack: string): Record<string, string[]> | undefined =>
    ((pack === 'core' ? core.extras : chapters.find((p) => p.id === pack)?.extras) as { cards?: Record<string, string[]> } | undefined)?.cards;
  const check = (at: string, ai: LooseEndDef['ai']) => {
    if (!ai.length || ai.length > 4) w.add(at, 'ai.shape', `${ai.length} rules; 1 to 4 fit on the card`);
    if (ai.length && ai[ai.length - 1]!.when.k !== 'always') w.add(at, 'ai.shape', 'the last rule is not "always"');
  };
  for (const { pack, list } of listOf(core, chapters, 'looseEnds')) for (const e of list) {
    const at = `${pack}.looseEnds.${e.id}`;
    check(at, e.ai);
    const cards = cardsOf(pack)?.[e.id];
    if (pack === 'core' ? cards?.length !== e.ai.length : cards && cards.length !== e.ai.length) w.add(at, 'ai.shape', `${cards?.length ?? 0} card lines for ${e.ai.length} rules`);
  }
  for (const p of chapters) for (const s of p.snarls ?? []) s.phases.forEach((ph, i) => check(`${p.id}.snarls.${s.id}.phases.${i}`, ph.ai));
}

export function familyRules(w: Walk, core: CorePack): void {
  for (const f of core.families) {
    const at = `core.families.${f.id}`;
    const mine = live(core.looseEnds).filter((e) => e.family === f.id);
    for (const tier of [1, 2, 3, 4]) {
      const n = mine.filter((e) => e.tier === tier).length;
      if (n !== 1) w.add(at, 'family.complete', `${n} Loose Ends at tier ${tier}`);
    }
    for (const e of mine) if (e.tier === 4 && e.archetype !== 'knotty') w.add(`core.looseEnds.${e.id}`, 'family.complete', 'a tier 4 is knotty');
    const keep = core.keeps.find((k) => k.id === f.keepId);
    const tables = new Map(core.lootTables.map((t) => [t.id, t]));
    const gives = (id: string, seen: string[] = []): boolean =>
      !seen.includes(id) && (tables.get(id)?.entries ?? []).some(({ drop }) => (drop.k === 'material' ? drop.id === keep?.dropId : drop.k === 'table' && gives(drop.id, [...seen, id])));
    for (const id of new Set(mine.map((e) => e.lootTableId))) if (keep && !gives(id)) w.add(`core.lootTables.${id}`, 'loot.keep', `never gives ${keep.dropId}, which ${f.name} turn into`);
  }
}

export function lootRules(w: Walk, core: CorePack, chapters: readonly ChapterPack[]): void {
  const groups = listOf(core, chapters, 'lootTables');
  const tables = new Map<string, LootTableDef>(groups.flatMap((g) => g.list.map((t) => [t.id, t] as const)));
  const items: ItemBaseDef[] = live(listOf(core, chapters, 'items').flatMap((g) => g.list));
  const twins = listOf(core, chapters, 'twins').some((g) => g.list.length);
  const loops = (id: string, seen: string[]): boolean =>
    seen.includes(id) || (tables.get(id)?.entries ?? []).some((e) => e.drop.k === 'table' && loops(e.drop.id, [...seen, id]));
  const fits = (b: ItemBaseDef, d: { slot?: string; tag?: string }, calling: CallingId) =>
    b.weight >= 1 && !b.storied && !b.twin && (!b.keep || d.tag !== undefined) && (!d.slot || b.slot === d.slot) && (!d.tag || (b.tags ?? []).includes(d.tag)) && (!b.callings || d.tag !== undefined || b.callings.includes(calling));
  const gives = (id: string, calling: CallingId, seen: string[] = []): boolean =>
    !seen.includes(id) && (tables.get(id)?.entries ?? []).some(({ weight, drop }) => weight >= 1 && (
      drop.k === 'material' || (drop.k === 'twin' && twins) || (drop.k === 'item' && items.some((b) => fits(b, drop, calling))) || (drop.k === 'table' && gives(drop.id, calling, [...seen, id]))));
  for (const { pack, list } of groups) for (const t of list) {
    const at = `${pack}.lootTables.${t.id}`;
    t.entries.forEach((e, i) => {
      if (!Number.isInteger(e.weight) || e.weight < 1) w.add(`${at}.entries.${i}`, 'loot.weights', `weight ${String(e.weight)}`);
      if (e.drop.k === 'material' && e.drop.max < e.drop.min) w.add(`${at}.entries.${i}`, 'loot.weights', `at most ${e.drop.max} but at least ${e.drop.min}`);
    });
    if (loops(t.id, [])) w.add(at, 'loot.cycle', 'leads back to itself');
    const empty = CORE_IDS.callings.filter((c) => !gives(t.id, c));
    if (empty.length) w.add(at, 'loot.empty', `never gives anything to ${empty.join(', ')}`);
  }
  // Shells and Pearls belong to the wallet, which content cannot reach.
  const scan = (x: unknown, path: string): void => {
    if (Array.isArray(x)) return x.forEach((v, i) => scan(v, `${path}.${(v as { id?: string } | null)?.id ?? i}`));
    if (typeof x !== 'object' || x === null) return;
    for (const [k, v] of Object.entries(x)) {
      const money = /^(shell|pearl)s?$/i;
      if ((money.test(k) && typeof v === 'number') || (k === 'id' && typeof v === 'string' && money.test(v))) w.add(`${path}.${k}`, 'loot.currency', 'Shells and Pearls are never content rewards');
      else scan(v, `${path}.${k}`);
    }
  };
  // The two places that name prices: what a station costs, and what a trader asks.
  scan({ ...core, stations: undefined, tuning: undefined }, 'core');
  for (const p of chapters) scan(p, p.id);
}

export function itemRules(w: Walk, core: CorePack, chapters: readonly ChapterPack[]): void {
  const groups = listOf(core, chapters, 'items');
  const all = new Map(groups.flatMap((g) => g.list.map((b) => [b.id, b] as const)));
  for (const slot of ['tool', 'garb', 'charm', 'memento']) {
    const n = live(core.items).filter((b) => b.slot === slot).length;
    if (n !== 15) w.add('core.items', 'item.slots', `${n} bases for the ${slot} slot`);
  }
  const twins = listOf(core, chapters, 'twins');
  for (const { pack, list } of groups) for (const b of list) {
    const at = `${pack}.items.${b.id}`;
    // A pack's Twin half may go without: its pair is its trait.
    if (!b.traits.length && !b.fixedTrait && !b.twin) w.add(at, 'item.traits', 'an empty trait pool');
    if (b.twin && !b.keep) w.add(at, 'item.twin', 'a Twin half is always kept');
    if (b.twin && !twins.some((g) => g.list.some((t) => t.id === b.twin!.id && t.halves[b.twin!.half === 'a' ? 0 : 1] === b.id))) w.add(at, 'item.twin', `"${b.twin.id}" does not name it as half ${b.twin.half}`);
  }
  for (const { pack, list } of twins) for (const t of list) {
    const ok = t.halves.length === 2 && t.halves[0] !== t.halves[1] && t.halves.every((id, i) => {
      const b = all.get(id);
      return b?.twin?.id === t.id && b.twin.half === (i ? 'b' : 'a');
    });
    if (!ok) w.add(`${pack}.twins.${t.id}`, 'item.twin', 'needs exactly two halves that point back at it');
  }
  for (const { pack, list } of listOf(core, chapters, 'recipes')) for (const r of list) {
    const at = `${pack}.recipes.${r.id}`;
    const two = (r.toPlus ?? 0) >= 4 || r.resultRarity === 3 || all.get(r.resultBaseId ?? '')?.storied === true;
    if (two !== (r.each !== undefined) || two === (r.cost !== undefined)) w.add(at, 'recipe.two-key', two ? 'needs the same from both partners (each)' : 'is made by one partner (cost)');
    const cost = Object.entries({ ...r.cost, ...r.each });
    if (!cost.length || cost.some(([, n]) => !Number.isInteger(n) || n < 1)) w.add(at, 'recipe.cost', 'every material needs a count of 1 or more');
  }
}

export function banterRules(w: Walk, core: CorePack, chapters: readonly ChapterPack[]): void {
  for (const [at, sets] of [['core', core.banter] as const, ...chapters.map((p) => [p.id, p.banter ?? []] as const)])
    for (const s of sets) if (!s.exchanges.some((x) => !x.a && !x.b)) w.add(`${at}.banter.${s.id}`, 'banter.fallback', 'one exchange must suit anybody: leave out both a and b');
}

export function knackRules(w: Walk, core: CorePack): void {
  for (const tier of [1, 2, 3]) {
    const tags = live(core.knacks).filter((k) => k.tier === tier).map((k) => k.tag);
    const want = [...CORE_IDS.callings, 'open', 'open', 'open', 'open'];
    if (!same([...tags].sort(), [...want].sort())) w.add('core.knacks', 'knack.pool', `tier ${tier} has ${tags.join(', ')}`);
  }
}

export function orderRules(w: Walk, core: CorePack, index: ContentIndex): void {
  // A set stays in use until the next one starts, and a new skill may push an old one out of the default loadout.
  for (const c of core.callings) c.defaultOrders.forEach(({ from, orders }, i) => {
    const until = c.defaultOrders[i + 1]?.from ?? 31;
    for (let level = from; level < until; level++) {
      const problems = validateOrders(orders, gateHero(index, level, c.id, 'a'), 3, index);
      if (problems.length) return w.add(`core.callings.${c.id}.defaultOrders.${from}`, 'orders.default', `at level ${level}: ${problems.join(', ')}`);
    }
  });
}
