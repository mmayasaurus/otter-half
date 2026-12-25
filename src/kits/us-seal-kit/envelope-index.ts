// One index per envelope collection, rebuilt only when the collection changes.
import type { Doc } from '@/core/sdk';
import type { EnvelopeEntry } from './envelope-logic';
import type { DoneDoc, EnvelopeDoc, OpenStampDoc } from './types';

const cache = new WeakMap<readonly Doc[], Map<string, EnvelopeEntry>>();

export function envelopeIndex(docs: readonly Doc[]): Map<string, EnvelopeEntry> {
  const known = cache.get(docs);
  if (known) return known;
  const index = new Map<string, EnvelopeEntry>();
  const entry = (id: string): EnvelopeEntry => {
    let e = index.get(id);
    if (!e) index.set(id, (e = { id }));
    return e;
  };
  for (const doc of docs) {
    if (doc.locked || doc.id.startsWith('_')) continue; // '_draft.…' belongs to usePrivateDraft
    const dot = doc.id.indexOf('.');
    if (dot < 0) entry(doc.id).main = doc.data as EnvelopeDoc;
    else if (doc.id.slice(dot) === '.p') entry(doc.id.slice(0, dot)).strict = doc.data as EnvelopeDoc;
    else if (doc.id.slice(dot) === '.o') entry(doc.id.slice(0, dot)).stamp = doc.data as OpenStampDoc;
  }
  cache.set(docs, index);
  return index;
}

const doneCache = new WeakMap<readonly Doc[], Map<string, number>>();

/** Document id → doneAt, from the kit's done-marker collection. */
export function doneIndex(docs: readonly Doc[]): Map<string, number> {
  let map = doneCache.get(docs);
  if (!map) {
    map = new Map();
    for (const d of docs) {
      const at = (d.data as Partial<DoneDoc> | null)?.doneAt;
      if (typeof at === 'number') map.set(d.id, at);
    }
    doneCache.set(docs, map);
  }
  return map;
}
