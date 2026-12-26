// Handing something out (spec 4.3). A grant may only ever create: it goes out as "this must not exist yet", because the
// same loot is handed out by both phones, and a late copy must not take back a thing that was given away meanwhile.
import type { Json } from '@/core/sdk';
import { COLL } from '../logic/docs';
import type { OwnedDoc, Row } from '../logic/docs';
import { firstUsableGrantId, keyedDocId } from '../logic/ids';
import { resolveGrantVariant } from '../logic/pick';
import { rawRows } from '../logic/visibility';
import type { ItemDef } from '../types';
import type { Cache } from './cache';
import type { GoodsDeps } from './deps';
import { isConflict, isOffline } from './errors';
import { joinChange } from './held';
import type { Held, HeldChange, HeldGrant } from './held';
import type { WhenBack } from './retry';

/** A caller waits this long for the server; after that the thing is theirs on this phone and follows by itself. */
export const ANSWER_MS = 4_000;

/** The answer of `job`, or 'late' when it takes too long. */
function soon<T>(job: Promise<T>): Promise<T | 'late'> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<'late'>((resolve) => { timer = setTimeout(() => resolve('late'), ANSWER_MS); });
  return Promise.race([job, late]).finally(() => clearTimeout(timer));
}

export interface Handed { row: Row<OwnedDoc>; fresh: boolean }
export interface Grants {
  /** `doc.variant` is worked out here; `asked` is the one the caller insists on */
  hand(def: ItemDef, doc: OwnedDoc, asked?: string): Promise<Handed>;
  /** an edit to something still on its way; false when there is no such thing */
  edit(id: string, change: HeldChange): boolean;
  /** sends what is still waiting; true when nothing is left */
  flush(): Promise<boolean>;
}

export function makeGrants(d: GoodsDeps, cache: Cache, held: Held, whenBack: WhenBack): Grants {
  const going = new Map<string, Promise<Handed | 'waiting'>>();

  /** Rules 3 to 5: the thing that is there already, or the document to create. */
  function place(def: ItemDef, doc: OwnedDoc, asked: string | undefined): { there: Row<OwnedDoc> } | { id: string; doc: OwnedDoc } {
    const { itemId, owner, key } = doc;
    const raw = rawRows(cache.owned());
    const same = key ? raw.find((r) => r.data.key === key && r.data.itemId === itemId) : undefined;
    if (same) return { there: same };
    if (def.multi) {
      const id = keyedDocId(itemId, key as string);
      const there = cache.ownedRow(id);
      return there ? { there } : { id, doc };
    }
    const form = resolveGrantVariant(def, raw, owner, asked);
    const variant = form === 'have-all' ? undefined : form.variant;
    const there = raw.find((r) => r.data.itemId === itemId && r.data.owner === owner && (r.data.variant ?? '') === (variant ?? ''));
    if (there) return { there };
    // a purchase in flight has its id to itself
    const id = firstUsableGrantId(owner, itemId, variant, (x) => {
      const cur = cache.ownedRow(x)?.data;
      return cur?.hold ? `held by ${cur.hold.by}` : cur?.owner;
    }).id;
    const { variant: _before, ...rest } = doc;
    return { id, doc: variant ? { ...rest, variant } : rest };
  }

  /** The thing exists now, as `row`. Edits made meanwhile follow, unless it moved on to somebody else. */
  async function landed(g: HeldGrant, row: Row<OwnedDoc>): Promise<void> {
    const change = held.get(g.id)?.change;
    const follow = change && row.data.owner === g.doc.owner ? d.db.merge(COLL.owned, row.id, change as unknown as Json) : undefined;
    held.drop(g.id);
    await follow;
  }

  async function send(first: HeldGrant): Promise<Handed | 'waiting'> {
    const def = d.catalog[first.doc.itemId];
    let g = first;
    for (let turn = 0; def && turn < 5; turn++) {
      try {
        await d.db.set(COLL.owned, g.id, g.doc as unknown as Json, { ifRev: 0 });
        await landed(g, { id: g.id, data: g.doc });
        return { row: cache.ownedRow(g.id) ?? { id: g.id, data: g.doc }, fresh: true };
      } catch (error) {
        if (isOffline(error)) {
          whenBack('things on their way', flush);
          return 'waiting';
        }
        if (!isConflict(error)) {
          held.drop(g.id); // refused for good; asking again would not help
          throw error;
        }
      }
      // Something has that id. Look again, now that the cache holds what is there.
      const { change } = held.get(g.id) ?? g;
      held.drop(g.id);
      const next = place(def, g.doc, g.asked);
      if ('there' in next) {
        const { there } = next;
        if (change && there.data.owner === g.doc.owner) await d.db.merge(COLL.owned, there.id, change as unknown as Json);
        // my own write whose answer got lost is still news to the caller
        const { acquiredAt, via, owner } = there.data;
        return { row: there, fresh: acquiredAt === g.doc.acquiredAt && via === g.doc.via && owner === g.doc.owner };
      }
      g = { ...g, id: next.id, doc: next.doc, ...(change ? { change } : {}) };
      held.put(g);
    }
    held.drop(g.id);
    throw new Error(`"${g.doc.itemId}" could not be handed out`);
  }

  /** One request per thing, however many ask for it. */
  function confirm(g: HeldGrant): Promise<Handed | 'waiting'> {
    let job = going.get(g.id);
    if (!job) {
      job = send(g).finally(() => { going.delete(g.id); });
      going.set(g.id, job);
    }
    return job;
  }

  async function flush(): Promise<boolean> {
    for (const { id } of held.list()) {
      const g = held.get(id);
      if (g && await confirm(g) === 'waiting') return false;
    }
    return true;
  }

  return {
    async hand(def, doc, asked) {
      const by = d.me()?.id;
      const spot = place(def, doc, asked);
      if ('there' in spot) return { row: spot.there, fresh: false };
      if (!by) throw new Error('Only a signed-in member can hand things out');
      const g: HeldGrant = { id: spot.id, by, doc: spot.doc, ...(asked ? { asked } : {}) };
      held.put(g);
      const job = confirm(g);
      const answer = await soon(job);
      if (answer === 'late') job.catch((e: unknown) => d.report('handing something out', e));
      if (answer === 'late' || answer === 'waiting') return { row: cache.ownedRow(g.id) ?? { id: g.id, data: g.doc }, fresh: true };
      return answer;
    },
    edit(id, change) {
      const g = held.get(id);
      if (!g) return false;
      held.put({ ...g, change: joinChange(g.change, change) });
      return true;
    },
    flush,
  };
}
