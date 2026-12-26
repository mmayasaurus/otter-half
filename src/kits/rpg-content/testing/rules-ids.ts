/// <reference types="node" />
import { gzipSync } from 'node:zlib';
import { BUILTIN_STATUSES } from '@/kits/rpg-engine';
import type { ChapterPack, CorePack, Id } from '@/kits/rpg-engine';
import { CORE_IDS, SYSTEM_FLAG } from '../ids';
import { itemShape } from '../sentences';
import { CORE_LISTS, PACK_LISTS, asArr, isObj, type Issue, type RefKind, type Walk } from './schema';

type Obj = Record<string, unknown>;
export interface IdLock { v: 1; ids: Record<string, string[]> }
interface Found { kind: string; id: string; path: string; pack: string; deprecated: boolean }

/** Every definition of every pack, by kind. A Snarl's own pull counts once, wherever else it is listed. */
export function definitions(core: CorePack, chapters: readonly ChapterPack[]): Found[] {
  const out: Found[] = [];
  const add = (pack: string, key: string, kind: string, d: unknown) => {
    if (isObj(d) && typeof d.id === 'string') out.push({ kind, id: d.id, path: `${pack}.${key}.${d.id}`, pack, deprecated: d.deprecated === true });
  };
  const from = (pack: string, p: Obj, spec: typeof CORE_LISTS) => {
    for (const [key, [kind]] of Object.entries(spec)) for (const d of asArr(p[key])) add(pack, key, kind, d);
  };
  from('core', core, CORE_LISTS);
  for (const d of asArr(core.actions)) add('core', 'actions', 'action', d);
  for (const c of asArr(core.callings)) if (isObj(c)) for (const p of asArr(c.paths)) add('core', `callings.${String(c.id)}.paths`, 'path', p);
  for (const pack of chapters) {
    from(pack.id, pack, PACK_LISTS);
    add(pack.id, 'chapter', 'chapter', pack.chapter);
    add(pack.id, 'region', 'region', pack.region);
    const listed = new Set(asArr(pack.pulls).map((p) => (isObj(p) ? p.id : '')));
    for (const s of asArr(pack.snarls)) if (isObj(s) && isObj(s.pull) && !listed.has(s.pull.id as string)) add(pack.id, `snarls.${String(s.id)}`, 'pull', s.pull);
  }
  return out;
}

/** Ids by kind, sorted: what the lock file holds. The practice chapter `fx0` never ships, so no save can hold its ids: it is left out. */
export function collectIds(core: CorePack, chapters: ChapterPack[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const d of definitions(core, chapters)) if (d.pack !== 'fx0') (out[d.kind] ??= []).push(d.id);
  return Object.fromEntries(Object.keys(out).sort().map((k) => [k, [...new Set(out[k])].sort()]));
}

export function mergeLocks(...locks: IdLock[]): IdLock {
  const ids: Record<string, string[]> = {};
  for (const lock of locks) for (const [kind, list] of Object.entries(lock.ids)) ids[kind] = [...(ids[kind] ?? []), ...list];
  return { v: 1, ids: Object.fromEntries(Object.keys(ids).sort().map((k) => [k, [...new Set(ids[k])].sort()])) };
}

export function checkLock(current: Record<string, string[]>, lock: IdLock): Issue[] {
  const out: Issue[] = [];
  const all = new Set([...Object.keys(current), ...Object.keys(lock.ids)]);
  for (const kind of [...all].sort()) {
    const now = new Set(current[kind]);
    const kept = new Set(lock.ids[kind]);
    for (const id of kept) if (!now.has(id)) out.push({ path: `${kind}.${id}`, rule: 'id.removed', message: `${kind} "${id}" is in the lock but gone from the data. Keep it and mark it deprecated.` });
    for (const id of now) if (!kept.has(id)) out.push({ path: `${kind}.${id}`, rule: 'id.unlocked', message: `${kind} "${id}" is new. Run the lock test with RPG_LOCK_WRITE=1.` });
  }
  return out;
}

const GRAMMAR = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const RESERVED = new Set(['any', 'none', 'self', 'partner', 'splice', ...CORE_IDS.actions, ...CORE_IDS.speakers]);
const CALLING_PREFIX: Record<string, string> = { breakwater: 'bw-', whipcord: 'wc-', weatherhand: 'wh-', kelpwright: 'kw-', lightkeeper: 'lk-', rigger: 'rg-' };
const CORE_PREFIX: Record<string, string> = {
  spliceHalf: 'sp-', looseEnd: 'le-', move: 'mv-', keep: 'keep-', item: 'it-', trait: 'tr-', twin: 'tw-', knack: 'kn-', lootTable: 'loot-', errand: 'errand-',
  oddJob: 'job-', banter: 'banter-', recipe: 'rc-',
};

export function idRules(w: Walk, defs: Found[], core: CorePack, chapters: readonly ChapterPack[]): void {
  const seen = new Map<string, string>();
  for (const d of defs) {
    if (d.id.length > 40 || !GRAMMAR.test(d.id)) w.add(d.path, 'id.grammar', `"${d.id}" is not lower-case words joined by single dashes, at most 40 characters`);
    if (d.kind !== 'action' && RESERVED.has(d.id)) w.add(d.path, 'id.reserved', `"${d.id}" is a reserved word`);
    const key = `${d.kind}:${d.id}`;
    if (seen.has(key)) w.add(d.path, 'id.duplicate', `${d.kind} "${d.id}" is also at ${seen.get(key)!}`);
    else seen.set(key, d.path);
    if (d.pack === 'core') {
      const want = CORE_PREFIX[d.kind];
      if (want && !d.id.startsWith(want)) w.add(d.path, 'id.grammar', `a core ${d.kind} starts with "${want}"`);
    } else if (d.kind !== 'chapter' && d.kind !== 'region' && !d.id.startsWith(`${d.pack}-`)) {
      w.add(d.path, 'id.pack-prefix', `"${d.id}" does not start with "${d.pack}-"`);
    }
  }
  for (const s of core.skills) {
    const want = CALLING_PREFIX[s.calling];
    if (want && !s.id.startsWith(want)) w.add(`core.skills.${s.id}`, 'id.grammar', `a ${s.calling} skill starts with "${want}"`);
  }
  for (const p of chapters) if (p.chapter?.id !== p.id) w.add(`${p.id}.chapter`, 'id.pack-prefix', `the pack is "${p.id}" but its chapter is "${p.chapter?.id}"`);
  for (const [key, ids] of Object.entries(CORE_IDS)) {
    if (key === 'speakers') continue;
    const real = asArr((core as Obj)[key]).map((d) => (isObj(d) ? String(d.id) : ''));
    const at = ids.findIndex((id, i) => id !== real[i]);
    if (at >= 0 || real.length !== ids.length) {
      const i = at >= 0 ? at : ids.length;
      w.add(`core.${key}`, 'id.core-ids', `CORE_IDS.${key} and the data differ at ${i}: "${ids[i] ?? 'nothing'}" and "${real[i] ?? 'nothing'}"`);
    }
  }
}

const AUTO = new Set(['auto:cash', 'auto:setup', 'auto:protect', 'auto:untie', 'auto:big']);
const KNOWN_CHAPTER = /^ch[0-9]$/;

export function refRules(w: Walk, defs: Found[], core: CorePack, chapters: readonly ChapterPack[]): void {
  const byKind = new Map<string, Map<string, boolean>>();
  const put = (kind: string, id: string, deprecated: boolean) => byKind.set(kind, (byKind.get(kind) ?? new Map<string, boolean>()).set(id, deprecated));
  for (const d of defs) put(d.kind, d.id, d.deprecated);
  for (const s of BUILTIN_STATUSES) put('status', s.id, false);
  for (const p of [core, ...chapters]) for (const id of Object.keys((p.lines as Obj | undefined) ?? {})) put('line', id, false);
  // Whoever moves in is an option of a chapter's bunk list, by its bare option id. Some of them are not people.
  const lodgers = new Set(chapters.flatMap((p) => (p.pickLists ?? []).flatMap((l) => l.options.map((x) => x.id))));
  /** true: deprecated, false: fine, undefined: not there. */
  const look = (kind: RefKind | string, id: Id): boolean | undefined => {
    const at = (...kinds: string[]) => kinds.map((k) => byKind.get(k)?.get(id)).find((x) => x !== undefined);
    if (kind === 'heroUse') return AUTO.has(id) ? false : at('skill', 'action');
    if (kind === 'poolCache') return at('cache', 'lootTable');
    if (kind === 'speaker') return (CORE_IDS.speakers as readonly string[]).includes(id) ? false : at('npc');
    if (kind === 'lodger') return lodgers.has(id) ? false : at('npc');
    // A pack may name a chapter that is not loaded beside it.
    if (kind === 'chapter' && KNOWN_CHAPTER.test(id)) return false;
    return at(kind);
  };
  for (const r of w.refs) {
    const got = look(r.kind, r.id);
    if (got === undefined) w.add(r.path, r.rule, `there is no ${r.kind} "${r.id}"`);
    else if (got && !r.deprecated) w.add(r.path, 'ref.deprecated', `${r.kind} "${r.id}" is deprecated`);
  }
  const SUFFIX: readonly (readonly [RegExp, (m: RegExpExecArray) => boolean])[] = [
    [/^sys-calling-(.+)$/, (m) => look('calling', m[1]!) !== undefined], [/^sys-origin-(.+)$/, (m) => look('origin', m[1]!) !== undefined],
    [/^sys-temper-(.+)$/, (m) => look('temperament', m[1]!) !== undefined], [/^sys-knack-(.+)$/, (m) => look('knack', m[1]!) !== undefined],
    [/^sys-trait-(brawn|finesse|wits|heart)-[1-9]$/, () => true], [/^sys-tied-(.+)$/, (m) => look('chapter', m[1]!) !== undefined],
    [/^sys-(both-here|fray-holding|unsaid)$/, () => true],
  ];
  for (const f of w.flags) {
    if (!KNOWN_CHAPTER.test(f.chapterId) && f.chapterId !== 'core' && look('chapter', f.chapterId) === undefined)
      w.add(f.path, 'ref.missing', `flag "${f.flag}" belongs to "${f.chapterId}", which is no chapter`);
    if (!SYSTEM_FLAG.test(f.flag)) continue;
    const hit = SUFFIX.map(([re, ok]) => ({ m: re.exec(f.flag), ok })).find((x) => x.m);
    if (!f.read) w.add(f.path, 'flag.unread', `"${f.flag}" is a system flag; content only reads those`);
    else if (!hit || !hit.ok(hit.m!)) w.add(f.path, 'ref.missing', `there is no system flag "${f.flag}"`);
  }
  for (const o of core.origins) if (o.flag !== `sys-origin-${o.id}`) w.add(`core.origins.${o.id}.flag`, 'ref.missing', `an Origin's flag is "sys-origin-${o.id}"`);
}

export function collectArtRefs(w: Walk): { id: Id; kind: string; from: string }[] {
  return w.arts.map((a) => ({ ...a }));
}

/** Returns the planned ids in use, so the caller can print them once. */
export function artRules(w: Walk, artIds: readonly Id[], planned: readonly Id[]): Id[] {
  const drawn = new Set(artIds);
  const coming = new Set(planned);
  const waiting = new Set<Id>();
  for (const a of w.arts) {
    if (drawn.has(a.id)) continue;
    // Only the four materials are drawn; every other one shows the tied sack by design.
    if (coming.has(a.id) || (a.kind === 'material' && a.id.startsWith('mat-'))) waiting.add(a.id);
    else w.add(a.from, 'art.missing', `no art kit draws "${a.id}"`);
  }
  return [...waiting].sort();
}

/** Everything that is drawn needs words for whoever cannot see it. An NPC always has some: its name, species and role. */
export function lookRules(w: Walk, core: CorePack, chapters: readonly ChapterPack[]): void {
  for (const b of core.buffs) if (!b.icon) w.add(`core.buffs.${b.id}`, 'art.unused', `"${b.id}" has no icon`);
  for (const p of [core, ...chapters]) {
    const at = 'id' in p ? (p as ChapterPack).id : 'core';
    const pack = p as Partial<ChapterPack>;
    const plain = (key: string, id: Id) => {
      if (!(pack.lines?.[`look-${id}`] ?? '').trim()) w.add(`${at}.${key}.${id}`, 'art.unused', `"${id}" is drawn, but nothing says what it looks like: write extras.looks["${id}"]`);
    };
    for (const e of pack.looseEnds ?? []) plain('looseEnds', e.id);
    for (const s of pack.snarls ?? []) plain('snarls', s.id);
    for (const i of pack.items ?? []) if (!itemShape(i.art)) plain('items', i.id);
  }
}

export const CORE_MAX_BYTES = 40_000;
export function sizeRule(w: Walk, core: CorePack): void {
  const bytes = gzipSync(JSON.stringify(core)).length;
  if (bytes > CORE_MAX_BYTES) w.add('core', 'bundle.size', `the core is ${bytes} bytes gzipped, over ${CORE_MAX_BYTES}`);
}

/** Any way to name the test-only entry: by alias or by a relative path, the entry itself or a file under it. */
const TEST_ENTRY = /['"`][^'"`\n]*\brpg-content\/testing(?:\/[^'"`\n]*|\.tsx?)?['"`]/;
/** Source files outside tests that name the test-only entry. Give it `{ path: source }` for everything under src/. */
export function testingLeaks(files: Record<string, string>): Issue[] {
  return Object.entries(files)
    .filter(([path, source]) => !/\.(test|spec|test-util)\.tsx?$/.test(path) && !path.includes('kits/rpg-content/testing') && TEST_ENTRY.test(source))
    .map(([path]) => ({ path, rule: 'bundle.testing-leak', message: 'imports the test-only entry of rpg-content' }));
}
