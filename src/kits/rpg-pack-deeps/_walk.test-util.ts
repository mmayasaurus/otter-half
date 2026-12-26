/** Test helpers: walk every scene of a chapter every way it can go. Imported by `*.test.ts` files only. */
import type { Beat, ChapterPack, FlagCond, Id, SceneDef } from '@/kits/rpg-engine';

/** Facts by name: `flag` for the chapter's own, `ch7:flag` for another one's. */
export type Facts = Record<string, number>;
const nameOf = (c: FlagCond): string => (c.chapterId ? `${c.chapterId}:${c.flag}` : c.flag);
export function holds(cond: FlagCond, facts: Facts): boolean {
  const v = facts[nameOf(cond)] ?? 0, n = cond.n ?? 0;
  switch (cond.op) {
    case 'set': return v > 0;
    case 'unset': return v === 0;
    case 'eq': return v === n;
    case 'gte': return v >= n;
    case 'lt': return v < n;
  }
}

export interface Path { beats: Beat[]; picks: string[]; bands: string[]; words: number }
const count = (s: string): number => s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
const wordsIn = (b: Beat): number => (b.k === 'line' || b.k === 'spotlight' ? count(b.text) : 0);

/** Every way through a scene with these facts: each option anybody could take, each band of each check. Throws on a loop or a dead end. */
export function walk(scene: SceneDef, start: Facts): Path[] {
  const sections = new Map(scene.sections.map((s) => [s.id, s.beats]));
  const done: Path[] = [];
  const enter = (id: Id, facts: Facts, so: Path, seen: Id[]): void => {
    const beats = sections.get(id);
    if (!beats) throw new Error(`${scene.id}: no section "${id}"`);
    if (seen.includes(id)) throw new Error(`${scene.id}: "${id}" is entered twice`);
    const p: Path = { ...so, beats: [...so.beats], picks: [...so.picks], bands: [...so.bands] };
    for (const b of beats) {
      if (!(b.if ?? []).every((c) => holds(c, facts))) continue;
      p.beats.push(b);
      p.words += wordsIn(b);
      if (b.k === 'goto') return enter(b.to, facts, p, [...seen, id]);
      if (b.k === 'choice' || b.k === 'crossroads') {
        const open = b.options.filter((o) => (o.if ?? []).every((c) => holds(c, facts)));
        if (!open.some((o) => !o.needs)) throw new Error(`${scene.id}: "${b.id}" has nothing everybody can take`);
        for (const o of open) {
          const next = { ...facts, ...Object.fromEntries((o.set ?? []).map((s) => [s.flag, s.n ?? 1])) };
          enter(o.to!, next, { ...p, words: p.words + count(o.label), picks: [...p.picks, `${b.id}:${o.id}`] }, [...seen, id]);
        }
        return;
      }
      if (b.k === 'check') {
        for (const [band, to] of Object.entries({ setback: b.setback, mixed: b.mixed, clean: b.clean, flourish: b.flourish ?? b.clean }))
          enter(to, facts, { ...p, bands: [...p.bands, band] }, [...seen, id]);
        return;
      }
    }
    done.push(p);
  };
  enter(scene.sections[0]!.id, start, { beats: [], picks: [], bands: [], words: 0 }, []);
  return done;
}

/** Every flag condition anywhere in a value, with the name it is known by in the whole pack: `ch7:side`. */
export function reads(x: unknown, chapterId: Id): { name: string; cond: FlagCond }[] {
  if (Array.isArray(x)) return x.flatMap((y) => reads(y, chapterId));
  if (typeof x !== 'object' || x === null) return [];
  const o = x as Record<string, unknown>;
  const own = typeof o.flag === 'string' && typeof o.op === 'string' ? [o as unknown as FlagCond] : [];
  return [...own.map((cond) => ({ name: `${cond.chapterId ?? chapterId}:${cond.flag}`, cond })), ...Object.values(o).flatMap((y) => reads(y, chapterId))];
}
/** Every flag a scene can write, with its value. */
export const writes = (scene: SceneDef): [flag: string, n: number][] => scene.sections.flatMap((s) => s.beats).flatMap((b): [string, number][] => {
  if (b.k === 'give') return Object.entries(b.bundle.flags ?? {});
  if (b.k === 'choice' || b.k === 'crossroads') return b.options.flatMap((o) => (o.set ?? []).map((f): [string, number] => [f.flag, f.n ?? 1]));
  return [];
});
/** All combinations of the values that a scene's own conditions can meet: 0, and everything some scene of the pack writes. */
export function factSets(packs: ChapterPack[], chapterId: Id, scene: SceneDef): Facts[] {
  const values = new Map<string, Set<number>>();
  for (const { cond } of reads(scene, chapterId)) values.set(nameOf(cond), new Set([0, ...(cond.n !== undefined ? [cond.n] : [1])]));
  for (const p of packs) for (const s of p.scenes ?? []) for (const [flag, n] of writes(s)) values.get(p.id === chapterId ? flag : `${p.id}:${flag}`)?.add(n);
  return [...values].reduce<Facts[]>((sets, [flag, ns]) => sets.flatMap((f) => [...ns].map((n) => ({ ...f, [flag]: n }))), [{}]);
}
/** Every string in a value that a player can read, with where it stands. */
export function strings(x: unknown, path = ''): { path: string; text: string }[] {
  if (typeof x === 'string') return [{ path, text: x }];
  if (Array.isArray(x)) return x.flatMap((y, i) => strings(y, `${path}.${(y as { id?: string } | null)?.id ?? i}`));
  if (typeof x !== 'object' || x === null) return [];
  return Object.entries(x).flatMap(([k, v]) => strings(v, `${path}.${k}`));
}
