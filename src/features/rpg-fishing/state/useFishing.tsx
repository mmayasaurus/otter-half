// Everything fishing reads and writes, gathered once. All calls to the Adventure's save kit are in this file and in chores.ts.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { getPref, setPref } from '@/core/prefs';
import { db, newId, now, useCollection, useConnection, useMe, usePartner, usePresence } from '@/core/sdk';
import { day, useToday } from '@/core/services';
import type { HeroLook, Id, MemberId } from '@/kits/rpg-engine';
import { COLLECTIONS, rpg, rpgLinks, rpgMoments, useCodex, useParty } from '@/kits/rpg-save';
import type { Campaign } from '@/kits/rpg-save';
import { T } from '../content/lines';
import { entryOf, speciesAt, spotOf, SPOTS } from '../content';
import { bookEntry, bothHooks, crateId, hasMet, landedBy, landingsAt, metAt, readAll, readCrate, readRecord, readTackle, recordId, shelve, type BookEntry, type Shelf } from '../logic/book';
import { planCast, planFor, zoneOf } from '../logic/cast';
import { landing } from '../logic/land';
import type { CastPlan, CrateDoc, Entry, Parcel, SpotDef, TackleDoc } from '../model';
import { CRATES, DOC_V, RECORDS, TACKLE } from '../model';
import { say } from '../say';
import { createChores } from './chores';
import { devNext } from './dev';
import { MARKS, useFishingSettings, type FishingSettings } from './settings';

export interface Person { id: MemberId; name: string; look?: HeroLook }
export type Tag = 'book' | 'both' | 'first' | 'best';
/** What a landing changed, for the card. */
export interface LandNews { plan: CastPlan; entry: Entry; tags: Tag[]; newForPair: boolean; firstEver: boolean; parcels: Parcel[] }
export interface PartnerLanding { castId: string; species: Id; at: number }

export interface Fishing {
  seed: string; me: Person; partner: Person | null; settings: FishingSettings;
  loading: boolean; online: boolean;
  spots: { spot: SpotDef; open: boolean }[];
  shelf: Shelf; crate: CrateDoc | null; tackleOf(id: MemberId): TackleDoc | undefined;
  nameOf(id: MemberId): string; lookOf(id: MemberId): HeroLook | undefined;
  entry(species: Id): BookEntry | null; both(species: Id): boolean; met(spotId: Id): number;
  /** The biggest I ever landed of it, or null. */
  myBest(species: Id): number | null;
  hasLanded(species: Id): boolean; nothingYet: boolean;
  /** Where the partner sits right now, and what came up on their line last. */
  partnerSpot: Id | null; partnerLast: PartnerLanding | null;
  plan(spot: SpotDef, d: number): CastPlan;
  land(plan: CastPlan): LandNews | null;
  pin(species: Id, mm: number | null, remark: Id): void;
}

const Ctx = createContext<Fishing | null>(null);
export function useFishing(): Fishing {
  const f = useContext(Ctx);
  if (!f) throw new Error('useFishing outside of the Quay');
  return f;
}

const quietly = (work: Promise<unknown>): void => { work.catch(() => undefined); };
/** What this phone has right now, not what the last render showed. */
const fresh = <R,>(coll: string, id: string, read: (row: { id: string; data: unknown }) => R | null): R | null => {
  const doc = db.get<unknown>(coll, id);
  return doc ? read(doc) : null;
};
const freshShelf = (): Shelf => shelve(readAll(db.list<unknown>(RECORDS), readRecord));
const marks = (): string[] => getPref<string[]>(MARKS, []);

export function FishingProvider({ campaign, children, onJoint }: { campaign: Campaign; children: ReactNode; onJoint?: (spotId: Id) => void }): ReactNode {
  const { seed, linesTied } = campaign;
  const meMember = useMe();
  const partnerMember = usePartner();
  const party = useParty();
  const presence = usePresence();
  const { online } = useConnection();
  const today = useToday();
  const settings = useFishingSettings();
  const codex = useCodex('fish');
  const records = useCollection<unknown>(RECORDS);
  const tackles = useCollection<unknown>(TACKLE);
  const crates = useCollection<unknown>(CRATES);
  const loading = records.loading || tackles.loading || crates.loading;

  const meId = meMember.id;
  const partnerId = partnerMember?.id ?? null;
  const shelf = useMemo(() => shelve(readAll(records.docs, readRecord)), [records.docs]);
  const tackle = useMemo(() => new Map(readAll(tackles.docs, readTackle).map((t) => [t.by, t])), [tackles.docs]);
  const crate = useMemo(() => readAll(crates.docs, readCrate).find((c) => c.by === meId && c.day === today) ?? null, [crates.docs, meId, today]);

  // ---- chores: when the feature opens, when the signal is back, and after a landing
  const live = useRef({ online, partnerId, codex, onJoint });
  useEffect(() => { live.current = { online, partnerId, codex, onJoint }; });
  const chores = useMemo(() => createChores({
    rpg, moments: rpgMoments, db: { list: (c) => db.list<unknown>(c), batch: (ops) => db.batch(ops) },
    online: () => live.current.online, today: () => day.today(), daysSince: (d) => day.diff(d, day.today()), me: meId,
    members: () => (live.current.partnerId ? [meId, live.current.partnerId] : [meId]),
    noted: (key) => db.get(COLLECTIONS.receipts, key) !== undefined, codex: () => live.current.codex,
    done: { has: (m) => marks().includes(m), add: (m) => setPref(MARKS, [...marks().filter((x) => x !== m), m]) },
    onJoint: (spotId) => live.current.onJoint?.(spotId),
  }), [meId]);
  // both hooks may come from the other phone: then this one has its own half to ask for
  const crossed = partnerId ? [...shelf.keys()].filter((id) => bothHooks(shelf, id, [meId, partnerId])).length : 0;
  useEffect(() => { if (!loading && online) void chores.run(); }, [chores, loading, online, crossed]);
  useEffect(() => {
    if (loading) return;
    quietly(db.load(COLLECTIONS.codex).then(() => { chores.repairCodex(); }));
  }, [chores, loading]);

  // ---- people
  const { me: myHero, partner: theirHero } = party;
  const nameOf = useCallback((id: MemberId): string => (id === meId ? myHero?.name ?? meMember.name : theirHero?.name ?? partnerMember?.name ?? ''), [meId, myHero, meMember.name, theirHero, partnerMember]);
  const lookOf = useCallback((id: MemberId): HeroLook | undefined => (id === meId ? myHero : theirHero)?.look, [meId, myHero, theirHero]);

  // ---- the water
  const plan = useCallback((spot: SpotDef, d: number): CastPlan => {
    const at = now();
    const book = freshShelf();
    const base = { seed, castId: newId(), spot, zone: zoneOf(d), hour: new Date(at).getHours() };
    const mine = landedBy(book, meId);
    if (import.meta.env.DEV && devNext.species) {
      const { species } = devNext;
      devNext.species = null;
      return planFor(base, species, false);
    }
    return planCast({
      ...base, mine, pair: new Set(book.keys()), landingsHere: landingsAt(book, spot.id, meId),
      sinceNew: fresh(TACKLE, meId, readTackle)?.sinceNew[spot.id] ?? 0,
    });
  }, [seed, meId]);

  const land = useCallback((p: CastPlan): LandNews | null => {
    const spot = spotOf(p.spot)!;
    const entry = entryOf(p.species)!;
    const at = now();
    const today_ = day.key(at);
    const book = freshShelf();
    const firstEver = landedBy(book, meId).size === 0;
    const l = landing({
      seed, plan: p, spot, me: meId, at, day: today_,
      record: fresh(RECORDS, recordId(p.species, meId), readRecord), tackle: fresh(TACKLE, meId, readTackle), crate: fresh(CRATES, crateId(today_, meId), readCrate),
    });
    if (!l) return null;
    quietly(db.batch(l.ops));

    const newForPair = !book.has(p.species);
    const both = l.firstForMe && partnerId !== null && hasMet(book, p.species, partnerId);
    quietly(rpg.discover('fish', p.species, meId));
    if (entry.kind === 'fish') {
      rpgMoments.bump('rpg.fish', 1);
      if (newForPair) {
        quietly(rpg.say({ kind: 'fish.first', by: meId, chapterId: spot.needs, data: { fish: entry.def.name, spot: spot.name } }));
        if (metAt(book, spot.id) + 1 === speciesAt(spot.id).length) {
          quietly(rpgMoments.post('fish-spot', say(T.feedSpot, { spot: spot.name }), { weight: 2, dedupeKey: `rpg.fish-spot.${spot.id}`, link: rpgLinks.fishing() }));
        }
      }
    }
    void chores.run();
    const tags: Tag[] = [];
    if (newForPair) tags.push('book');
    if (both) tags.push('both');
    if (l.firstForMe) tags.push('first');
    if (l.newBest) tags.push('best');
    return { plan: p, entry, tags: tags.slice(0, 2), newForPair, firstEver, parcels: l.parcels.map((x) => x.parcel) };
  }, [seed, meId, partnerId, chores]);

  const pin = useCallback((species: Id, mm: number | null, remark: Id): void => {
    quietly(db.merge(TACKLE, meId, { v: DOC_V, by: meId, pin: { species, mm, remark, at: now() } }));
  }, [meId]);

  // ---- the partner, if they are here
  const partnerSpot = presence.online && presence.at ? /^\/f\/rpg-fishing\/spot\/([a-z-]+)/.exec(presence.at)?.[1] ?? null : null;
  const last = partnerId ? tackle.get(partnerId)?.recent[0] : undefined;

  const value = useMemo((): Fishing => {
    const me: Person = { id: meId, name: nameOf(meId), look: lookOf(meId) };
    const partner: Person | null = partnerId ? { id: partnerId, name: nameOf(partnerId), look: lookOf(partnerId) } : null;
    const entry = (species: Id): BookEntry | null => bookEntry(species, shelf, tackle);
    return {
      seed, me, partner, settings, loading, online, shelf, crate, nameOf, lookOf, entry, plan, land, pin,
      spots: SPOTS.map((spot) => ({ spot, open: linesTied.includes(spot.needs) })),
      tackleOf: (id) => tackle.get(id), both: (id) => partnerId !== null && bothHooks(shelf, id, [meId, partnerId]), met: (id) => metAt(shelf, id),
      myBest: (id) => entry(id)?.lines.find((x) => x.by === meId)?.mm ?? null, hasLanded: (id) => hasMet(shelf, id, meId), nothingYet: shelf.size === 0,
      partnerSpot, partnerLast: last ? { castId: last.castId, species: last.species, at: last.at } : null,
    };
  }, [seed, meId, partnerId, nameOf, lookOf, settings, loading, online, shelf, tackle, crate, plan, land, pin, linesTied, partnerSpot, last]);
  return <Ctx value={value}>{children}</Ctx>;
}
