/** Test helpers: read every string of a chapter and walk every scene. Imported by `*.test.ts` files only. */
import type { Beat, ChapterPack, FlagCond, Id, SceneDef } from '@/kits/rpg-engine';

/** Keys whose strings are words a player reads. Everything else is an id, an enum or an art reference. */
const TEXT_KEYS = new Set(['title', 'text', 'label', 'blurb', 'alt', 'yarn', 'name', 'desc', 'body', 'card', 'role', 'intro', 'done', 'fray',
  'heave', 'clue', 'prompt', 'greetings', 'finds', 'lines', 'hints', 'together', 'feed', 'recap', 'ends', 'endCards', 'oona', 'toast', 'star',
  'line', 'wrong', 'shell', 'species']);

export interface Words { path: string; text: string }
/** Every string a player can read, with where it stands. Compiled banter repeats its base lines, so each line counts once per set. */
export function strings(pack: ChapterPack): Words[] {
  const out: Words[] = [];
  const go = (x: unknown, path: string, reading: boolean): void => {
    if (typeof x === 'string') { if (reading) out.push({ path, text: x }); return; }
    if (Array.isArray(x)) { x.forEach((y, i) => go(y, `${path}.${(y as { id?: string } | null)?.id ?? i}`, reading)); return; }
    if (typeof x !== 'object' || x === null) return;
    for (const [k, v] of Object.entries(x)) {
      if (k === 'pulls' && path === pack.id) continue; // the same object also hangs on its Snarl
      if (k === 'k' || k === 'who' || k === 'id') continue;
      go(v, `${path}.${k}`, reading || TEXT_KEYS.has(k));
    }
  };
  const { banter, ...rest } = pack;
  go(rest, pack.id, false);
  for (const set of banter ?? []) {
    const seen = new Set<string>();
    for (const ex of set.exchanges) for (const [, text] of ex.lines) if (!seen.has(text)) { seen.add(text); out.push({ path: `${pack.id}.banter.${set.id}`, text }); }
  }
  return out;
}
export const countWords = (s: string): number => s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;

export type Facts = Record<string, number>;
export function holds(cond: FlagCond, facts: Facts): boolean {
  const v = facts[cond.flag] ?? 0, n = cond.n ?? 0;
  switch (cond.op) {
    case 'set': return v > 0;
    case 'unset': return v === 0;
    case 'eq': return v === n;
    case 'gte': return v >= n;
    case 'lt': return v < n;
  }
}

export interface Walk { sections: Id[]; beats: Beat[]; wrote: Facts; picks: string[] }
/** Every way through a scene with these facts: each option anybody could take, each check band. Throws on a loop or an empty choice. */
export function walk(scene: SceneDef, facts: Facts): Walk[] {
  const byId = new Map(scene.sections.map((s) => [s.id, s]));
  const done: Walk[] = [];
  const enter = (id: Id, so: Walk): void => {
    if (so.sections.includes(id)) throw new Error(`${scene.id}: "${id}" is entered twice`);
    const section = byId.get(id);
    if (!section) throw new Error(`${scene.id}: no section "${id}"`);
    const w: Walk = { sections: [...so.sections, id], beats: [...so.beats], wrote: { ...so.wrote }, picks: [...so.picks] };
    for (const b of section.beats) {
      if (b.if && !b.if.every((c) => holds(c, facts))) continue;
      w.beats.push(b);
      if (b.k === 'goto') return enter(b.to, w);
      if (b.k === 'give') Object.assign(w.wrote, b.bundle.flags);
      if (b.k === 'choice' || b.k === 'crossroads') {
        const open = b.options.filter((o) => (o.if ?? []).every((c) => holds(c, facts)));
        if (!open.some((o) => !o.needs)) throw new Error(`${scene.id}: "${b.id}" has nothing everybody can take`);
        for (const o of open) {
          const wrote = { ...w.wrote, ...Object.fromEntries((o.set ?? []).map((s) => [s.flag, s.n ?? 1])) };
          enter(o.to!, { ...w, wrote, picks: [...w.picks, `${b.id}:${o.id}`] });
        }
        return;
      }
      if (b.k === 'check') {
        for (const [band, to] of Object.entries({ setback: b.setback, mixed: b.mixed, clean: b.clean, flourish: b.flourish ?? b.clean })) {
          enter(to, { ...w, picks: [...w.picks, `${b.id}:${band}`] });
        }
        return;
      }
    }
    done.push(w);
  };
  enter(scene.sections[0]!.id, { sections: [], beats: [], wrote: {}, picks: [] });
  return done;
}

/** Every condition of a pack, with where it is read. */
export function readsOf(pack: ChapterPack): { at: string; cond: FlagCond }[] {
  const out: { at: string; cond: FlagCond }[] = [];
  const go = (x: unknown, at: string): void => {
    if (Array.isArray(x)) return x.forEach((y) => go(y, at));
    if (typeof x !== 'object' || x === null) return;
    const o = x as Record<string, unknown>;
    if (typeof o.flag === 'string' && typeof o.op === 'string') out.push({ at, cond: o as unknown as FlagCond });
    for (const v of Object.values(o)) go(v, at);
  };
  for (const key of ['scenes', 'camps', 'quests', 'tending'] as const) for (const def of pack[key] ?? []) go(def, def.id);
  return out;
}
/** Every flag a scene can write, with its values. */
export function writesOf(scene: SceneDef): [flag: string, n: number][] {
  return scene.sections.flatMap((s) => s.beats.flatMap((b): [string, number][] => {
    if (b.k === 'give') return Object.entries(b.bundle.flags ?? {});
    if (b.k === 'choice' || b.k === 'crossroads') return b.options.flatMap((o) => (o.set ?? []).map((x): [string, number] => [x.flag, x.n ?? 1]));
    return [];
  }));
}
/** All value combinations of the flags one scene reads: 0 and every value somebody can write. */
export function factSets(pack: ChapterPack, scene: SceneDef): Facts[] {
  const values = new Map<string, Set<number>>();
  for (const { at, cond } of readsOf(pack)) if (at === scene.id && !cond.flag.startsWith('sys-')) values.set(cond.flag, new Set([0]));
  for (const s of pack.scenes ?? []) for (const [flag, n] of writesOf(s)) values.get(flag)?.add(n);
  const two = { 'sys-calling-breakwater': 1, 'sys-calling-lightkeeper': 1 };
  return [...values].reduce<Facts[]>((sets, [flag, ns]) => sets.flatMap((f) => [...ns].map((n) => ({ ...f, [flag]: n }))), [two]);
}
