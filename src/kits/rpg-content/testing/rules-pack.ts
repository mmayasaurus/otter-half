import { SYSTEM_FLAG } from '../ids';
import type { Beat, ChapterPack, CorePack, FlagCond, Id, LooseEndDef, NodeKind, Option, SceneDef } from '@/kits/rpg-engine';
import type { RefKind, Walk } from './schema';

type Resolve = (kind: RefKind, id: Id) => boolean;

export function encounterRules(w: Walk, core: CorePack, chapters: readonly ChapterPack[]): void {
  const ends = new Map<Id, LooseEndDef>([core, ...chapters].flatMap((p) => ((p.looseEnds ?? []) as LooseEndDef[]).map((e) => [e.id, e] as const)));
  const minLevel = (core.tuning?.tierMinLevel ?? [1, 3, 6, 9]) as number[];
  for (const p of chapters) {
    for (const e of p.encounters) {
      const at = `${p.id}.encounters.${e.id}`;
      const [lo, hi] = e.band?.settledPct ?? [];
      const [short, long] = e.band?.rounds ?? [];
      if (lo === undefined || hi === undefined || short === undefined || long === undefined) w.add(at, 'encounter.band', 'no band; definePack fills one in');
      else if (lo > hi || short > long) w.add(at, 'encounter.band', 'the band is upside down');
      if (e.foes.length > 4 || (!e.foes.length && !e.snarl)) w.add(at, 'encounter.foes', `${e.foes.length} Loose Ends`);
      for (const id of new Set(e.foes)) {
        const tier = ends.get(id)?.tier;
        if (tier && e.level < minLevel[tier - 1]!) w.add(at, 'encounter.tier-level', `"${id}" is tier ${tier}, meant for level ${minLevel[tier - 1]} and up`);
      }
    }
    for (const s of p.snarls ?? []) {
      const at = `${p.id}.snarls.${s.id}`;
      if (s.phases[0]?.belowPct !== 100) w.add(at, 'snarl.phases', 'the first phase starts at 100');
      s.phases.forEach((ph, i) => {
        if (i && ph.belowPct >= s.phases[i - 1]!.belowPct) w.add(`${at}.phases.${i}`, 'snarl.phases', 'phases run from high to low');
        const need = new Set((ph.knots.knots ?? []).flatMap((k) => (k.need && k.need !== 'any' ? [k.need] : [])));
        const together = core.callings.some((a) => core.callings.some((b) => [...need].every((m) => a.applies.includes(m) || b.applies.includes(m))));
        if (!together) w.add(`${at}.phases.${i}`, 'snarl.phases', `no two Callings can leave ${[...need].join(', ')} between them`);
        if (!ph.knots.count === !ph.knots.knots) w.add(`${at}.phases.${i}`, 'snarl.phases', 'give either count or knots');
      });
    }
  }
}

const ENDS = new Set<Beat['k']>(['goto', 'choice', 'crossroads', 'check']);
const JOINT = new Set<Beat['k']>(['crossroads', 'check', 'pull', 'toast', 'name', 'unsaid']);
function leadsTo(b: Beat): Id[] {
  if (b.k === 'goto') return [b.to];
  if (b.k === 'choice' || b.k === 'crossroads') return b.options.flatMap((o) => (o.to ? [o.to] : []));
  if (b.k === 'check') return [b.setback, b.mixed, b.clean, b.flourish].filter((x): x is Id => typeof x === 'string');
  return [];
}

export function sceneRules(w: Walk, chapters: readonly ChapterPack[]): void {
  for (const p of chapters) for (const s of p.scenes ?? []) scene(w, `${p.id}.scenes.${s.id}`, s);
}
function scene(w: Walk, at: string, s: SceneDef): void {
  const first = s.sections[0];
  if (!first || !first.beats.length) return w.add(at, 'scene.start', 'the first section is missing or empty');
  const byId = new Map(s.sections.map((x) => [x.id, x]));
  const seen = new Set([first.id]);
  const queue = [first.id];
  while (queue.length) {
    for (const b of byId.get(queue.shift()!)!.beats) {
      for (const to of leadsTo(b)) if (byId.has(to) && !seen.has(to)) {
        seen.add(to);
        queue.push(to);
      }
      if (ENDS.has(b.k) && !b.if) break;
    }
  }
  const joint = s.sections.some((x) => x.beats.some((b) => JOINT.has(b.k)));
  if (s.together && s.kind !== 'tieup' && !joint) w.add(at, 'scene.crossroads', 'marked together, but nothing in it needs two');
  for (const sec of s.sections) {
    const here = `${at}.sections.${sec.id}`;
    if (!seen.has(sec.id)) w.add(here, 'scene.reach', 'nothing leads here');
    sec.beats.forEach((b, i) => {
      const beat = `${here}.beats.${b.id ?? i}`;
      if (ENDS.has(b.k) && !b.if && i < sec.beats.length - 1) w.add(beat, 'scene.reach', `beats after an unconditional ${b.k} are never seen`);
      for (const to of leadsTo(b)) if (!byId.has(to)) w.add(beat, 'scene.dead-end', `there is no section "${to}"`);
      if (b.k === 'choice' || b.k === 'crossroads') {
        const open = (b.options as Option[]).some((o) => !o.if && !o.needs);
        if (b.options.length && !open) w.add(beat, 'scene.gated-off', 'every option has a condition, so somebody may have none');
      }
      if (b.k === 'crossroads' && (b.options.length < 2 || b.options.length > 4)) w.add(beat, 'scene.crossroads', `${b.options.length} options`);
      if (b.k === 'pull' && s.kind !== 'tieup') w.add(beat, 'scene.crossroads', 'a pull belongs in a tie-up');
      if (b.k === 'check') {
        const gone = (['setback', 'mixed', 'clean'] as const).filter((k) => typeof b[k] !== 'string');
        if (gone.length) w.add(beat, 'scene.check', `no ${gone.join(', ')} result`);
        if (![0, 1, 2, 3].includes(b.difficulty)) w.add(beat, 'scene.check', `difficulty ${String(b.difficulty)}`);
      }
    });
  }
}

export function flagRules(w: Walk, chapters: readonly ChapterPack[]): void {
  const loaded = new Set(chapters.map((p) => p.id));
  const key = (f: { chapterId: string; flag: string }) => `${f.chapterId}:${f.flag}`;
  const written = new Set(w.flags.filter((f) => !f.read).map(key));
  const read = new Set(w.flags.filter((f) => f.read).map(key));
  const told = new Set<string>();
  for (const f of w.flags) {
    if (SYSTEM_FLAG.test(f.flag) || !loaded.has(f.chapterId) || told.has(`${f.read}${key(f)}`)) continue;
    const other = f.read ? written : read;
    if (other.has(key(f))) continue;
    told.add(`${f.read}${key(f)}`);
    w.add(f.path, f.read ? 'flag.unwritten' : 'flag.unread', f.read ? `"${f.flag}" is read but nothing writes it` : `"${f.flag}" is written but nothing reads it`);
  }
}

/** Plays every quest from an empty flag set: scenes may be visited in any order, quests pay out once they are done. */
export function questRules(w: Walk, chapters: readonly ChapterPack[]): void {
  for (const p of chapters) {
    const quests = p.quests ?? [];
    const fromQuest = new Set(quests.map((q) => `${p.id}.quests.${q.id}`));
    const owner = (path: string) => [...fromQuest].find((q) => path === q || path.startsWith(`${q}.`));
    const writes = w.flags.filter((f) => !f.read);
    const name = (f: FlagCond) => {
      const m = /^([a-z0-9]+):(.+)$/.exec(f.flag);
      return m ? `${m[1]}:${m[2]}` : `${f.chapterId ?? p.id}:${f.flag}`;
    };
    const loaded = new Set(chapters.map((x) => x.id));
    const have = new Set(writes.filter((f) => !owner(f.path)).map((f) => `${f.chapterId}:${f.flag}`));
    const met = (c: FlagCond) => c.op === 'unset' || c.op === 'lt' || SYSTEM_FLAG.test(c.flag) || !loaded.has(name(c).split(':')[0]!) || have.has(name(c));
    const conds = (q: (typeof quests)[number]) => [...q.requires, ...q.steps.flatMap((s) => (s.goal.k === 'flag' ? [s.goal.cond] : []))];
    const done = new Set<Id>();
    for (let grew = true; grew;) {
      grew = false;
      for (const q of quests) {
        if (done.has(q.id) || !conds(q).every(met)) continue;
        done.add(q.id);
        grew = true;
        for (const f of writes) if (owner(f.path) === `${p.id}.quests.${q.id}`) have.add(`${f.chapterId}:${f.flag}`);
      }
    }
    const stuck = quests.filter((q) => !done.has(q.id));
    const payer = (flag: string) => stuck.find((q) => writes.some((f) => owner(f.path) === `${p.id}.quests.${q.id}` && `${f.chapterId}:${f.flag}` === flag));
    const waitsFor = (q: (typeof quests)[number]) => conds(q).filter((c) => !met(c)).flatMap((c) => payer(name(c)) ?? []);
    const circles = (start: (typeof quests)[number]) => {
      const seen = new Set<Id>();
      const go = (q: (typeof quests)[number]): boolean => waitsFor(q).some((n) => n.id === start.id || (!seen.has(n.id) && !!seen.add(n.id) && go(n)));
      return go(start);
    };
    for (const q of stuck) {
      if (circles(q)) w.add(`${p.id}.quests.${q.id}`, 'quest.acyclic', 'it waits for something that waits for it');
      else w.add(`${p.id}.quests.${q.id}`, 'quest.completable', `nothing ever sets ${conds(q).filter((c) => !met(c)).map((c) => c.flag).join(', ')}`);
    }
  }
}

const PIN_KIND: Record<NodeKind, RefKind> = {
  untangle: 'encounter', knotty: 'encounter', snarl: 'encounter', scene: 'scene', tieup: 'scene', camp: 'camp', trader: 'trader', cache: 'poolCache',
};
/** How many plans a chapter has. The fixture, and anything outside ch0 to ch9, may have any number. */
const planCount = (id: Id): number | undefined => (/^ch[0-9]$/.test(id) ? (id === 'ch0' ? 1 : id === 'ch9' ? 2 : 4) : undefined);

export function chapterRules(w: Walk, chapters: readonly ChapterPack[], resolves: Resolve): void {
  for (const p of chapters) {
    const at = `${p.id}.chapter`;
    const add = (path: string, message: string) => w.add(path, 'chapter.shape', message);
    const plans = p.chapter.expeditions;
    const want = planCount(p.id);
    if (want !== undefined && plans.length !== want) add(at, `${plans.length} expeditions; this chapter has ${want}`);
    plans.forEach((plan, i) => {
      const here = `${at}.expeditions.${i}`;
      if (plan.index !== i) add(here, `index is ${plan.index}`);
      for (const pin of plan.pins) for (const stop of [pin, ...(pin.then ? [pin.then] : [])]) {
        if (!resolves(PIN_KIND[stop.kind], stop.defId)) add(`${here}.pins.${pin.row}`, `there is no ${stop.kind} "${stop.defId}"`);
        if (pin.row >= plan.rows) add(`${here}.pins.${pin.row}`, `row ${pin.row} is off a ${plan.rows}-row map`);
      }
    });
    if (/^ch[1-8]$/.test(p.id) && (!p.chapter.snarlId || !p.snarls?.length)) add(at, 'chapters 1 to 8 end at a Snarl');
    for (const [i, m] of (p.fallbackMaps ?? []).entries())
      for (const n of m.nodes) if (n.defId && !resolves(PIN_KIND[n.kind], n.defId)) add(`${p.id}.fallbackMaps.${i}.${n.id}`, `there is no ${n.kind} "${n.defId}"`);
    for (const q of p.quests ?? []) for (const s of q.steps)
      if (s.goal.k === 'run' && !resolves(PIN_KIND[s.goal.kind], s.goal.defId)) w.add(`${p.id}.quests.${q.id}.steps.${s.id}`, 'ref.missing', `there is no ${s.goal.kind} "${s.goal.defId}"`);
  }
}
