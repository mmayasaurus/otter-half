// Everything that has been defined: Keystones, sets, items and number lines (spec 4.1).
import { validateKeystone, validateNumber, validateSet } from './rules';
import type { KeepsakesManifest, KeystoneDef, NumberDef, RuleIssue, SetDef, SetItem } from './types';

export interface ItemEntry {
  set: SetDef;
  item: SetItem;
}

export interface Registry {
  defineKeystones(defs: readonly KeystoneDef[]): void;
  defineSet(def: SetDef): void;
  defineNumbers(defs: readonly NumberDef[]): void;
  /** Registers a whole manifest; a broken definition is reported and skipped, never thrown. */
  addManifest(manifest: KeepsakesManifest, from: string): void;
  keystones(): readonly KeystoneDef[];
  sets(): readonly SetDef[];
  numbers(): readonly NumberDef[];
  keystone(id: string): KeystoneDef | undefined;
  set(id: string): SetDef | undefined;
  item(id: string): ItemEntry | undefined;
  subscribe(cb: () => void): () => void;
}

export class DefinitionError extends Error {
  constructor(readonly issues: readonly RuleIssue[]) {
    super(issues.map((i) => `[${i.rule}] ${i.id}: ${i.message}`).join('\n'));
    this.name = 'DefinitionError';
  }
}

const byOrder = <T extends { order?: number; id: string }>(a: T, b: T): number =>
  (a.order ?? 100) - (b.order ?? 100) || (a.id < b.id ? -1 : 1);

export function createRegistry(opts: { strict: boolean }): Registry {
  const keystones = new Map<string, KeystoneDef>();
  const sets = new Map<string, SetDef>();
  const numbers = new Map<string, NumberDef>();
  const items = new Map<string, ItemEntry>();
  const listeners = new Set<() => void>();
  let lists: { keystones: KeystoneDef[]; sets: SetDef[]; numbers: NumberDef[] } | null = null;

  const changed = (): void => {
    lists = null;
    for (const cb of [...listeners]) cb();
  };
  const all = () =>
    (lists ??= {
      keystones: [...keystones.values()],
      sets: [...sets.values()].sort(byOrder),
      numbers: [...numbers.values()].sort(byOrder),
    });

  /** true = store it. Same id with the same content is quietly fine. */
  function accept<T extends { id: string }>(map: Map<string, T>, def: T, issues: RuleIssue[], strict: boolean): boolean {
    const errors = issues.filter((issue) => issue.level === 'error');
    const known = map.get(def.id);
    if (known) {
      if (JSON.stringify(known) === JSON.stringify(def)) return false;
      errors.push({ rule: 'C4', id: def.id, message: 'already defined with different content', level: 'error' });
    }
    if (errors.length === 0) return true;
    const error = new DefinitionError(errors);
    if (strict) throw error;
    console.error(`[keepsakes] skipped a definition\n${error.message}`);
    return false;
  }

  function addKeystones(defs: readonly KeystoneDef[], strict: boolean): void {
    for (const def of defs) if (accept(keystones, def, validateKeystone(def), strict)) keystones.set(def.id, def);
    changed();
  }
  function addSet(def: SetDef, strict: boolean): void {
    if (!accept(sets, def, validateSet(def), strict)) return;
    sets.set(def.id, def);
    for (const item of def.items) items.set(item.id, { set: def, item });
    changed();
  }
  function addNumbers(defs: readonly NumberDef[], strict: boolean): void {
    for (const def of defs) if (accept(numbers, def, validateNumber(def), strict)) numbers.set(def.id, def);
    changed();
  }

  return {
    defineKeystones: (defs) => addKeystones(defs, opts.strict),
    defineSet: (def) => addSet(def, opts.strict),
    defineNumbers: (defs) => addNumbers(defs, opts.strict),
    addManifest(manifest, from) {
      try {
        addKeystones(manifest.keystones ?? [], false);
        for (const set of manifest.sets ?? []) addSet(set, false);
        addNumbers(manifest.numbers ?? [], false);
      } catch (error) {
        console.error(`[keepsakes] could not read ${from}`, error);
      }
    },
    keystones: () => all().keystones,
    sets: () => all().sets,
    numbers: () => all().numbers,
    keystone: (id) => keystones.get(id),
    set: (id) => sets.get(id),
    item: (id) => items.get(id),
    subscribe(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}
