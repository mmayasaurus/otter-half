/**
 * Test-only entry: `import { validateAll, balanceGate } from '@/kits/rpg-content/testing'` from a `*.test.ts` file, never from
 * anything that ships. See AUTHORING.md for what each rule wants.
 */
import { buildIndex } from '@/kits/rpg-engine';
import type { ChapterPack, CorePack, Id } from '@/kits/rpg-engine';
import { aiRules, banterRules, familyRules, itemRules, knackRules, lootRules, matrixRules, orderRules, skillRules, spliceRules, statusRules } from './testing/rules-core';
import { artRules, checkLock, collectArtRefs as artOf, collectIds, definitions, idRules, lookRules, refRules, sizeRule, type IdLock } from './testing/rules-ids';
import { chapterRules, encounterRules, flagRules, questRules, sceneRules } from './testing/rules-pack';
import { walk, type Issue, type RefKind } from './testing/schema';
import ownAllow from './lint-allow.json';
import { REVIEW_RULES } from './testing/words';

export type { Issue } from './testing/schema';
export type { IdLock } from './testing/rules-ids';
export type { TextKind } from './testing/words';
export { lintText, TEXT_LIMIT, textLength } from './testing/words';
export { PACK_EXTRAS } from './testing/schema';
export { checkLock, collectIds, mergeLocks, testingLeaks } from './testing/rules-ids';
export { baselinePlans, gateParty } from './testing/policy';
export { balanceGate, curveGate, mapGate } from './testing/gates';

export interface LintAllow { v: 1; allow: { path: string; rule: string; why: string }[] }

export function collectArtRefs(core: CorePack, chapters: ChapterPack[]): { id: Id; kind: string; from: string }[] {
  return artOf(walk(core, chapters, false));
}

const printed = new Set<string>();

/** Every rule of the catalogue over the core and the chapters given. `[]` means clean. */
export function validateAll(o: {
  core: CorePack; chapters: ChapterPack[]; artIds?: readonly Id[]; plannedArtIds?: readonly Id[]; lock?: IdLock; allow?: LintAllow;
}): Issue[] {
  const { core, chapters } = o;
  const w = walk(core, chapters);
  const defs = definitions(core, chapters);
  idRules(w, defs, core, chapters);
  // The rules below read the data as the engine's types promise it. With a broken shape they would only trip over it.
  if (!w.issues.some((i) => i.rule === 'shape.type' || i.rule === 'shape.missing')) {
    const known = new Set(defs.map((d) => `${d.kind}:${d.id}`));
    const resolves = (kind: RefKind, id: Id) => (kind === 'poolCache' ? known.has(`cache:${id}`) || known.has(`lootTable:${id}`) : known.has(`${kind}:${id}`));
    refRules(w, defs, core, chapters);
    skillRules(w, core);
    matrixRules(w, core);
    spliceRules(w, core);
    statusRules(w, core);
    aiRules(w, core, chapters);
    familyRules(w, core);
    lootRules(w, core, chapters);
    itemRules(w, core, chapters);
    knackRules(w, core);
    banterRules(w, core, chapters);
    lookRules(w, core, chapters);
    encounterRules(w, core, chapters);
    sceneRules(w, chapters);
    flagRules(w, chapters);
    questRules(w, chapters);
    chapterRules(w, chapters, resolves);
    sizeRule(w, core);
    if (!w.issues.some((i) => i.rule === 'id.duplicate')) orderRules(w, core, buildIndex(core, chapters));
    if (o.artIds) {
      const waiting = artRules(w, o.artIds, o.plannedArtIds ?? []).filter((id) => !printed.has(id));
      for (const id of waiting) printed.add(id);
      if (waiting.length) console.warn(`art.planned: ${waiting.length} ids draw a stand-in for now: ${waiting.join(', ')}`);
    }
  }
  if (o.lock) w.issues.push(...checkLock(collectIds(core, chapters), o.lock));

  const allow = o.allow?.allow ?? [];
  const used = new Set<number>();
  // What this kit has settled about its own core data holds in every pack's run too.
  const settled = new Set(ownAllow.allow.filter((a) => a.path.startsWith('core.')).map((a) => `${a.rule} ${a.path}`));
  const left = w.issues.filter((i) => {
    if (!REVIEW_RULES.has(i.rule)) return true;
    const at = allow.findIndex((a) => a.path === i.path && a.rule === i.rule && a.why.trim() !== '');
    if (at >= 0) used.add(at);
    return at < 0 && !settled.has(`${i.rule} ${i.path}`);
  });
  allow.forEach((a, i) => {
    if (!used.has(i)) left.push({ path: a.path, rule: 'allow.stale', message: `the allow entry for ${a.rule} matches nothing, or has no reason` });
  });
  return left;
}

/** The core and every chapter pack in the repository. Tests may load eagerly; the app never does. */
export async function loadEverything(): Promise<{ core: CorePack; chapters: ChapterPack[] }> {
  const { default: core } = await import('./core');
  const packs = import.meta.glob<{ default: ChapterPack[] }>('../rpg-pack-*/index.ts');
  const loaded = await Promise.all(Object.keys(packs).sort().map((path) => packs[path]!()));
  return { core, chapters: loaded.flatMap((m) => m.default) };
}
