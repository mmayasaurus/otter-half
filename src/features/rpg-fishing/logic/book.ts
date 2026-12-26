// Reading the shared book: careful readers, and what a page says about who met whom.
import type { Id, MemberId } from '@/kits/rpg-engine';
import { entryOf, ODDITIES, speciesAt, SPOTS } from '../content';
import type { CrateDoc, Pin, RecordDoc, Recent, SpotDef, TackleDoc } from '../model';
import { DOC_V } from '../model';

/** A document as the data layer hands it out: only the id and what is inside matter here. */
export interface Row { id: string; data: unknown }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const mmOf = (v: unknown): number | null => (isNum(v) ? v : null);
/** What every reader asks first. `null` for a document that is not ours to understand: it is left out, never deleted. */
const own = (row: Row): (Record<string, unknown> & { by: MemberId }) | null =>
  (isObj(row.data) && row.data.v === DOC_V && typeof row.data.by === 'string' && row.data.by !== '' ? row.data as Record<string, unknown> & { by: MemberId } : null);

export const recordId = (species: Id, by: MemberId): string => `${species}.${by}`;
export const crateId = (day: string, by: MemberId): string => `${day}.${by}`;

export function readRecord(row: Row): RecordDoc | null {
  const d = own(row);
  if (!d || typeof d.species !== 'string' || row.id !== recordId(d.species, d.by) || !isNum(d.firstAt)) return null;
  const best = isObj(d.best) && isNum(d.best.mm) ? { mm: d.best.mm, at: isNum(d.best.at) ? d.best.at : d.firstAt, castId: String(d.best.castId ?? '') } : undefined;
  return { v: DOC_V, species: d.species, by: d.by, firstAt: d.firstAt, n: isNum(d.n) ? d.n : 1, ...(best ? { best } : {}) };
}
function readPin(v: unknown): Pin | null {
  return isObj(v) && typeof v.species === 'string' && typeof v.remark === 'string' ? { species: v.species, mm: mmOf(v.mm), remark: v.remark, at: isNum(v.at) ? v.at : 0 } : null;
}
export function readTackle(row: Row): TackleDoc | null {
  const d = own(row);
  if (!d || row.id !== d.by) return null;
  const recent = (Array.isArray(d.recent) ? d.recent : []).flatMap((r: unknown): Recent[] =>
    (isObj(r) && typeof r.castId === 'string' && typeof r.species === 'string' && typeof r.spot === 'string' && isNum(r.at)
      ? [{ castId: r.castId, species: r.species, mm: mmOf(r.mm), spot: r.spot, at: r.at }] : []));
  const sinceNew = Object.fromEntries(Object.entries(isObj(d.sinceNew) ? d.sinceNew : {}).filter((e): e is [string, number] => isNum(e[1])));
  return { v: DOC_V, by: d.by, recent, sinceNew, pin: readPin(d.pin) };
}
export function readCrate(row: Row): CrateDoc | null {
  const d = own(row);
  if (!d || typeof d.day !== 'string' || row.id !== crateId(d.day, d.by)) return null;
  const parcels: CrateDoc['parcels'] = {};
  const settled: CrateDoc['settled'] = {};
  for (const k of ['1', '3', '6'] as const) {
    const p = isObj(d.parcels) ? d.parcels[k] : undefined;
    if (isObj(p) && isObj(p.mats)) {
      parcels[k] = { mats: Object.fromEntries(Object.entries(p.mats).filter((e): e is [string, number] => isNum(e[1]) && e[1] > 0)), xp: isNum(p.xp) ? p.xp : 0 };
    }
    if (isObj(d.settled) && d.settled[k] === true) settled[k] = true;
  }
  return { v: DOC_V, by: d.by, day: d.day, landed: isNum(d.landed) ? d.landed : 0, parcels, settled };
}
export const readAll = <T>(rows: readonly Row[], read: (row: Row) => T | null): T[] => rows.flatMap((r) => read(r) ?? []);

/** The records of both people, by species. */
export type Shelf = ReadonlyMap<Id, readonly RecordDoc[]>;
export function shelve(records: readonly RecordDoc[]): Shelf {
  const out = new Map<Id, RecordDoc[]>();
  for (const r of records) {
    if (!entryOf(r.species)) continue; // from a newer build: the page is left out, the document stays
    const at = out.get(r.species);
    if (at) at.push(r); else out.set(r.species, [r]);
  }
  return out;
}

export interface BookLine { by: MemberId; firstAt: number; mm: number | null }
export interface BookEntry {
  species: Id;
  /** Who met it first; equal times go to the smaller member id. */
  first: BookLine;
  /** One line per person, in no order that means anything. */
  lines: BookLine[];
}
/** `null` while neither has met it. `recent` mends a best that a second phone of the same person wrote over. */
export function bookEntry(species: Id, shelf: Shelf, tackle: ReadonlyMap<MemberId, TackleDoc>): BookEntry | null {
  const records = shelf.get(species);
  if (!records?.length) return null;
  const lines = records.map((r): BookLine => {
    const sizes = (tackle.get(r.by)?.recent ?? []).flatMap((c) => (c.species === species && c.mm !== null ? [c.mm] : []));
    if (r.best) sizes.push(r.best.mm);
    return { by: r.by, firstAt: r.firstAt, mm: sizes.length ? Math.max(...sizes) : null };
  });
  const [first] = lines.toSorted((a, b) => a.firstAt - b.firstAt || (a.by < b.by ? -1 : 1));
  return { species, first: first!, lines };
}

export const hasMet = (shelf: Shelf, species: Id, by: MemberId): boolean => shelf.get(species)?.some((r) => r.by === by) ?? false;
export const bothHooks = (shelf: Shelf, species: Id, members: readonly MemberId[]): boolean => members.length === 2 && members.every((m) => hasMet(shelf, species, m));
/** The regular species of a spot that either of us has met. */
export const metAt = (shelf: Shelf, spotId: Id): number => speciesAt(spotId).filter((s) => shelf.has(s.id)).length;
export const landedBy = (shelf: Shelf, by: MemberId): Set<Id> => new Set([...shelf.keys()].filter((id) => hasMet(shelf, id, by)));
/** Everything one person ever landed at a spot, its oddity too. */
export function landingsAt(shelf: Shelf, spotId: Id, by: MemberId): number {
  const ids = [...speciesAt(spotId), ...ODDITIES.filter((o) => o.spot === spotId)].map((s) => s.id);
  return ids.reduce((sum, id) => sum + (shelf.get(id)?.find((r) => r.by === by)?.n ?? 0), 0);
}
/** Spots where one same regular species has both hooks: each earns one joint act, once. */
export const jointSpots = (shelf: Shelf, members: readonly MemberId[]): SpotDef[] => SPOTS.filter((s) => speciesAt(s.id).some((f) => bothHooks(shelf, f.id, members)));
