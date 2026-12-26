// Things this phone has handed out and the server has not confirmed yet. They are kept on the device and laid over the
// synced list, so they can be seen and used at once, without a write that could overwrite what became of them elsewhere.
import type { ItemMeta, MemberId } from '../types';
import { GRANTS_KEY } from '../logic/docs';
import type { OwnedDoc, Row } from '../logic/docs';
import { isOwnedDoc } from '../logic/visibility';
import type { GoodsDeps } from './deps';

/** Edits made before the thing was confirmed; null removes. They follow as an ordinary merge. */
export interface HeldChange { meta?: Record<string, string | number | null>; inUse?: string | null }
export interface HeldGrant {
  id: string;
  /** whose phone handed it out: another account on this device leaves it alone */
  by: MemberId;
  doc: OwnedDoc;
  /** the tint the caller asked for; without one a clash may turn into the next tint */
  asked?: string;
  change?: HeldChange;
}

export interface Held {
  /** mine, oldest first; the same array until something changes */
  list(): readonly HeldGrant[];
  get(id: string): HeldGrant | undefined;
  put(grant: HeldGrant): void;
  drop(id: string): void;
  subscribe(cb: () => void): () => void;
  /** the synced rows plus what is still on its way */
  over(rows: Row<OwnedDoc>[]): Row<OwnedDoc>[];
}

export function joinChange(a: HeldChange | undefined, b: HeldChange): HeldChange {
  const out: HeldChange = { ...a, ...b };
  if (a?.meta && b.meta) out.meta = { ...a.meta, ...b.meta };
  return out;
}

/** The document as it will be once the edits have followed. */
export function changed(doc: OwnedDoc, change: HeldChange | undefined): OwnedDoc {
  if (!change) return doc;
  const { inUse, meta, ...out }: OwnedDoc = doc;
  const use = change.inUse === undefined ? inUse : change.inUse;
  if (use) (out as OwnedDoc).inUse = use;
  const all: ItemMeta = {};
  for (const [k, v] of Object.entries({ ...meta, ...change.meta })) if (v !== null && v !== undefined) all[k] = v;
  if (Object.keys(all).length) (out as OwnedDoc).meta = all;
  return out;
}

const isGrant = (x: unknown): x is HeldGrant => {
  const g = x as Partial<HeldGrant> | null;
  return typeof g === 'object' && g !== null && typeof g.id === 'string' && typeof g.by === 'string' && isOwnedDoc(g.doc);
};

export function makeHeld(d: GoodsDeps): Held {
  /** The device's list. Read back before every change: a second tab may have added to it. */
  let all: HeldGrant[] = [];
  let raw: string | null | undefined;
  let mine: { me: string | undefined; from: HeldGrant[]; list: readonly HeldGrant[] } | null = null;
  let laid: { rows: Row<OwnedDoc>[]; list: readonly HeldGrant[]; out: Row<OwnedDoc>[] } | null = null;
  const subs = new Set<() => void>();

  function load(): void {
    const now = d.storage.get(GRANTS_KEY);
    if (now === raw) return;
    raw = now;
    if (now === null) { all = []; return; }
    try {
      const list = JSON.parse(now) as unknown;
      all = Array.isArray(list) ? list.filter(isGrant) : [];
    } catch (error) {
      d.report('things on their way', error);
      all = [];
    }
  }
  function save(next: HeldGrant[]): void {
    all = next;
    if (next.length) d.storage.set(GRANTS_KEY, JSON.stringify(next));
    else d.storage.remove(GRANTS_KEY);
    // storage can be full or blocked: then this list lives as long as the app does
    raw = d.storage.get(GRANTS_KEY);
    for (const cb of [...subs]) cb();
  }

  const held: Held = {
    list() {
      if (raw === undefined) load();
      const me = d.me()?.id;
      if (mine?.me !== me || mine?.from !== all) mine = { me, from: all, list: all.filter((g) => g.by === me) };
      return (mine as { list: readonly HeldGrant[] }).list;
    },
    get: (id) => held.list().find((g) => g.id === id),
    put(grant) {
      load();
      const at = all.findIndex((g) => g.id === grant.id && g.by === grant.by);
      save(at < 0 ? [...all, grant] : all.map((g, i) => (i === at ? grant : g)));
    },
    drop(id) {
      load();
      const me = d.me()?.id;
      save(all.filter((g) => g.id !== id || g.by !== me));
    },
    subscribe(cb) {
      subs.add(cb);
      return () => { subs.delete(cb); };
    },
    over(rows) {
      const list = held.list();
      if (!list.length) return rows;
      if (laid?.rows === rows && laid.list === list) return laid.out;
      const there = new Set(rows.map((r) => r.id));
      const out = [...rows, ...list.filter((g) => !there.has(g.id)).map((g) => ({ id: g.id, data: changed(g.doc, g.change) }))];
      laid = { rows, list, out };
      return out;
    },
  };
  return held;
}
