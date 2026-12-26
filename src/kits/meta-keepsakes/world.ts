// One immutable picture of everything the Logbook knows, built from the local cache. All reads go through it.
import { COLL, DAY_MS, KIT } from './config';
import type { Ambient, CoreRecord, KitDb, Ports, Who } from './kitdb';
import type { Registry } from './registry';
import { markValue, moduleOf, zeroStat } from './stats';
import { TIER_KEYS, viewOf, type EvalContext } from './evaluate';
import { drawsOf, sameDayFinds, setView, winnerOf, type SetContext } from './sets';
import type {
  CardDoc, CounterDoc, ItemState, KeystoneDef, KeystoneState, KeystoneView, MarkDoc, MemberId, PrivateCounterDoc,
  SeenDoc, SetDef, SetState, SetView, StatValue,
} from './types';

export const CAIRN_BUILDERS = `${KIT}.cairn-builders`;
const PILLARS: Readonly<Record<string, string>> = {
  pet: 'cove', us: 'together', word: 'play', arcade: 'play', table: 'play', party: 'play', rpg: 'adventure',
};
const SHELVES = new Set(['word', 'arcade', 'table', 'party']);
/** Not "things you tried". */
const NOT_THINGS = new Set(['meta', KIT]);

export interface World {
  who: Who;
  ambient: Ambient;
  now: number;
  read(stat: string): StatValue;
  readPrivate(stat: string): number;
  evalContext: EvalContext;
  /** Shared or, for a personal Keystone, my private state. */
  keystoneState(def: KeystoneDef): KeystoneState | undefined;
  keystoneView(def: KeystoneDef): KeystoneView;
  /** Every stored state I may see: shared ones and my own. */
  states: readonly { docId: string; id: string; mine: boolean; state: KeystoneState }[];
  item(id: string): ItemState | undefined;
  set(id: string): SetState | undefined;
  setContext(def: SetDef): SetContext;
  setView(def: SetDef): SetView;
  cards: readonly { docId: string; card: CardDoc }[];
  card(docId: string): CardDoc | undefined;
  seen: SeenDoc;
  /** Modules either of us has tried, without who or when. */
  tried: readonly string[];
}

export const stateDocId = (def: Pick<KeystoneDef, 'id' | 'scope'>, me: MemberId): string =>
  def.scope === 'member' ? `${def.id}__${me}` : def.id;
export const privateId = (name: string, me: MemberId): string => `${name}__${me}`;
export const markId = (name: string, key: string): string => `${name}__${key}`;

const asObject = <T>(data: unknown): T | undefined => (typeof data === 'object' && data !== null ? (data as T) : undefined);

function index<T>(db: KitDb, coll: string): Map<string, T> {
  const out = new Map<string, T>();
  for (const doc of db.list(coll)) {
    const data = asObject<T>(doc.data);
    if (data) out.set(doc.id, data);
  }
  return out;
}

const add = (into: Record<string, number>, id: string, by: number): void => {
  into[id] = (into[id] ?? 0) + by;
};

export function buildWorld(db: KitDb, ports: Ports, registry: Registry, ambient: Ambient, who: Who): World {
  const now = ports.now();
  const states = index<KeystoneState>(db, COLL.keystones);
  const counters = index<CounterDoc>(db, COLL.counters);
  const secret = index<PrivateCounterDoc>(db, COLL.private);
  const items = index<ItemState>(db, COLL.items);
  const sets = index<SetState>(db, COLL.sets);
  const cards = index<CardDoc>(db, COLL.cards);
  const seen = index<SeenDoc>(db, COLL.seen).get(who.me) ?? {};

  const marks = new Map<string, Map<string, Set<MemberId>>>([['meta.tried', new Map()]]);
  const mark = (name: string, key: string, by: Iterable<MemberId>): void => {
    const keys = marks.get(name) ?? new Map<string, Set<MemberId>>();
    marks.set(name, keys);
    keys.set(key, new Set([...(keys.get(key) ?? []), ...by]));
  };
  for (const doc of index<MarkDoc>(db, COLL.marks).values()) if (doc.n && doc.k) mark(doc.n, doc.k, Object.keys(doc.by ?? {}));

  // Whoever has a number under a module's name has tried that module.
  for (const [name, doc] of counters) {
    const module = moduleOf(name);
    if (NOT_THINGS.has(module)) continue;
    // Something finished together was tried by both.
    const both = doc.r && /\.(together|coop)$/.test(name) ? who.members : [];
    const by = [...Object.keys(doc.m ?? {}), ...Object.keys(doc.b ?? {}), ...both];
    if (by.length > 0) mark('meta.tried', module, by);
  }
  for (const [name, keys] of [...marks]) {
    const module = moduleOf(name);
    if (!NOT_THINGS.has(module)) for (const by of keys.values()) mark('meta.tried', module, by);
  }
  for (const [module, rec] of Object.entries(ambient.core)) {
    const by = who.members.filter((id) => (rec.plays[id] ?? 0) > 0);
    if (by.length > 0) mark('meta.tried', module, by);
  }

  const counterValue = (name: string): StatValue => {
    const doc = counters.get(name);
    return { r: doc?.r ?? 0, m: { ...doc?.m }, b: { ...doc?.b } };
  };

  /** Totals of every '<module>…<suffix>' counter, module by module. */
  function bySuffix(suffix: string): Map<string, StatValue> {
    const out = new Map<string, StatValue>();
    for (const [name, doc] of counters) {
      const module = moduleOf(name);
      if (module === 'meta' || !name.endsWith(suffix)) continue;
      const sum = out.get(module) ?? zeroStat();
      sum.r += doc.r ?? 0;
      for (const [id, n] of Object.entries(doc.m ?? {})) add(sum.m, id, n);
      out.set(module, sum);
    }
    return out;
  }
  const total = (v: StatValue | undefined): number => (v ? v.r + Object.values(v.m).reduce((a, b) => a + b, 0) : 0);

  /**
   * A cross-app counter. Most games report to the platform's own play record, some bump a counter, some do both:
   * per module the larger of the two counts, so nothing is lost and nothing counts twice.
   */
  function perMember(suffix: string, core: (rec: CoreRecord) => Record<MemberId, number>): StatValue {
    const own = bySuffix(suffix);
    const out = zeroStat();
    for (const module of new Set([...own.keys(), ...Object.keys(ambient.core)])) {
      const mine = own.get(module) ?? zeroStat();
      const rec = ambient.core[module];
      const theirs = rec ? core(rec) : {};
      out.r += mine.r;
      for (const id of new Set([...Object.keys(mine.m), ...Object.keys(theirs)])) {
        add(out.m, id, Math.max(mine.m[id] ?? 0, theirs[id] ?? 0));
      }
    }
    return out;
  }
  function raftLevel(suffixes: string[], core: (rec: CoreRecord) => number): StatValue {
    const own = suffixes.map(bySuffix);
    const out = zeroStat();
    for (const module of new Set([...own.flatMap((m) => [...m.keys()]), ...Object.keys(ambient.core)])) {
      const rec = ambient.core[module];
      out.r += Math.max(own.reduce((n, m) => n + total(m.get(module)), 0), rec ? core(rec) : 0);
    }
    return out;
  }
  const raft = (n: number): StatValue => ({ r: n, m: {}, b: {} });
  /** Levels: readable as a sum and as a best. */
  const level = (n: number): StatValue => ({ r: n, m: {}, b: { raft: n } });

  const PROBES: Readonly<Record<string, () => StatValue>> = {
    'meta.together-days': () => level(ambient.togetherDays),
    'meta.bond-level': () => level(ambient.bondLevel),
    'meta.days-afloat': () => raft(Math.max(0, Math.round(
      (Date.parse(`${ports.dayOf(now)}T00:00:00Z`) - Date.parse(`${ports.dayOf(who.createdAt)}T00:00:00Z`)) / DAY_MS,
    ))),
    'meta.pillars': () => {
      const found = new Set([...(marks.get('meta.tried')?.keys() ?? [])].map((id) => PILLARS[id.split('-')[0]!]).filter(Boolean));
      return raft(found.size);
    },
    'meta.shelves': () => {
      const found = [...(marks.get('meta.tried')?.keys() ?? [])].map((id) => id.split('-')[0]!).filter((p) => SHELVES.has(p));
      return raft(new Set(found).size);
    },
    'meta.plays': () => perMember('.plays', (rec) => rec.plays),
    'meta.wins': () => perMember('.wins', (rec) => rec.vsWins),
    'meta.together': () => raftLevel(['.together', '.coop'], (rec) => rec.together),
    'meta.coop': () => raftLevel(['.coop'], (rec) => rec.coop),
    'meta.items-found': () => {
      const out = zeroStat();
      for (const state of items.values()) {
        const by = winnerOf(state)?.draw.by;
        if (by) add(out.m, by, 1);
      }
      return out;
    },
    'meta.pairs-joined': () => raft(registry.sets().reduce(
      (n, def) => n + def.items.filter((i) => i.half === 'left' && items.get(i.id)?.placed !== undefined).length, 0,
    )),
    'meta.sets-complete': () => raft([...sets.values()].filter((s) => s.completedAt !== undefined).length),
    'meta.raft-tiers': () => raft([...states].reduce(
      (n, [id, s]) => (id.includes('__') || id === CAIRN_BUILDERS ? n : n + TIER_KEYS.filter((k) => s.at?.[k]).length), 0,
    )),
    'meta.cards-kept': () => {
      const out = zeroStat();
      for (const card of cards.values()) {
        if (!card.by || card.by === 'raft') out.r += 1;
        else add(out.m, card.by, 1);
      }
      return out;
    },
    'meta-economy.giftSent': () => ({ r: 0, m: { ...ambient.pouches.sent }, b: {} }),
    'meta-economy.giftOpened': () => ({ r: 0, m: { ...ambient.pouches.opened }, b: {} }),
    'meta.same-day-finds': () => raft(registry.sets().some((def) => sameDayFinds(def, (id) => items.get(id), ports.dayOf)) ? 1 : 0),
  };

  function coreValue(module: string, field: string): StatValue {
    const rec = ambient.core[module];
    if (!rec) return zeroStat();
    if (field === 'plays') return { r: 0, m: rec.plays, b: {} };
    if (field === 'wins') return { r: 0, m: rec.wins, b: {} };
    if (field === 'best') return { r: 0, m: {}, b: rec.best };
    if (field === 'vs.draws') return raft(rec.draws);
    const wins = who.members.map((id) => rec.vsWins[id] ?? 0);
    if (field === 'vs.played') return raft(rec.draws + wins.reduce((a, b) => a + b, 0));
    if (field === 'vs.eachWon') return raft(wins.length < 2 ? 0 : Math.min(...wins));
    return zeroStat();
  }

  const memo = new Map<string, StatValue>();
  const read = (stat: string): StatValue => {
    const known = memo.get(stat);
    if (known) return known;
    const at = stat.indexOf('.core.');
    const keys = marks.get(stat);
    const probe = PROBES[stat];
    const value = probe
      ? probe()
      : at > 0
        ? coreValue(stat.slice(0, at), stat.slice(at + 6))
        : keys
          ? markValue(keys, who.members)
          : counterValue(stat);
    memo.set(stat, value);
    return value;
  };

  const evalContext: EvalContext = {
    me: who.me,
    members: who.members,
    read,
    readPrivate: (stat) => secret.get(privateId(stat, who.me))?.v ?? 0,
  };
  const keystoneState = (def: KeystoneDef): KeystoneState | undefined => states.get(stateDocId(def, who.me));
  const setContext = (def: SetDef): SetContext => ({
    me: who.me, members: who.members, now, items: (id) => items.get(id), set: sets.get(def.id),
  });

  return {
    who,
    ambient,
    now,
    read,
    readPrivate: evalContext.readPrivate,
    evalContext,
    keystoneState,
    keystoneView: (def) => viewOf(def, keystoneState(def), evalContext),
    states: [...states]
      .map(([docId, state]) => ({ docId, id: docId.split('__')[0]!, mine: docId.includes('__'), state }))
      .filter((s) => !s.mine || s.docId.endsWith(`__${who.me}`)),
    item: (id) => items.get(id),
    set: (id) => sets.get(id),
    setContext,
    setView: (def) => setView(def, setContext(def)),
    cards: [...cards].map(([docId, card]) => ({ docId, card })),
    card: (docId) => cards.get(docId),
    seen,
    // Counters of a whole domain ('rpg.nodes') and of kits like this one are not modules to try.
    tried: [...(marks.get('meta.tried')?.keys() ?? [])].filter((id) => id.includes('-') && !id.startsWith('meta-')),
  };
}

/** Does this item state hold the given draw? */
export const hasDraw = (state: ItemState | undefined, drawId: string): boolean => drawsOf(state).some(([id]) => id === drawId);
