// One internal camp shape, whatever a content pack ships. Pure.
import type { FlagCond, Id } from '@/kits/rpg-engine';
import { otherSeat } from './camp';
import type { Camp, CampBanter, CampVignette, Seat } from './types';

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj | null => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : null);
const str = (x: unknown): string | null => (typeof x === 'string' && x.trim() !== '' ? x : null);
const list = (x: unknown): unknown[] | null => (Array.isArray(x) && x.length > 0 ? (x as unknown[]) : null);

/** Every entry, or null when one of them is something else: half a camp is an unknown camp. */
function all<T>(xs: unknown[] | null, one: (x: unknown, i: number) => T | null): T[] | null {
  const out = xs?.map(one);
  return out && out.every((x) => x !== null) ? (out as T[]) : null;
}

/** `{p}` is whoever opened the stop and `{q}` the other. */
const named = (text: string, opener: Seat): string => text.replace(/\{p(?=['}])/g, `{${opener}`).replace(/\{q(?=['}])/g, `{${otherSeat(opener)}`);

function vignette(x: unknown, opener: Seat): CampVignette | null {
  const v = obj(x);
  const id = str(v?.id);
  const text = str(v?.text);
  if (!v || !id || !text) return null;
  const lodger = str(v.withGuest);
  const cond = list(v.if) as FlagCond[] | null;
  return { id, text: named(text, opener), ...(cond ? { if: cond } : {}), ...(lodger ? { lodger } : {}) };
}
const plainLine = (x: unknown, i: number, opener: Seat): CampVignette | null => {
  const text = str(x);
  return text ? { id: `s${i}`, text: named(text, opener) } : null;
};

function vignettesOf(raw: Obj, opener: Seat): CampVignette[] | null {
  if (list(raw.vignettes)) return all(list(raw.vignettes), (x) => vignette(x, opener));
  if (list(raw.settles)) return all(list(raw.settles), (x, i) => plainLine(x, i, opener));
  if (raw.settle === undefined) return null;
  const settle = str(raw.settle) ? [plainLine(raw.settle, 0, opener)!] : all(list(raw.settle), (x, i) => plainLine(x, i, opener) ?? vignette(x, opener));
  if (!settle) return null;
  const lodgers = Object.entries(obj(raw.lodgerLines) ?? {}).flatMap(([lodger, text]) =>
    (str(text) ? [{ id: `lodger-${lodger}`, text: named(String(text), opener), lodger }] : []));
  return [...settle, ...lodgers];
}

const SEAT_OF: Record<string, (opener: Seat) => Seat> = { a: () => 'a', b: () => 'b', p: (o) => o, q: (o) => otherSeat(o) };
function line(x: unknown, opener: Seat): CampBanter['lines'][number] | null {
  const o = Array.isArray(x) ? { who: x[0] as unknown, text: x[1] as unknown } : obj(x);
  if (!o) return null;
  const who = SEAT_OF[String((o as Obj).who ?? (o as Obj).slot)]?.(opener);
  const text = str((o as Obj).text);
  if (!who || !text) return null;
  const variants = obj((o as Obj).by) ?? obj((o as Obj).variants);
  const by = variants && Object.fromEntries(Object.entries(variants).flatMap(([t, said]) => (str(said) ? [[t, named(String(said), opener)]] : [])));
  return { who, text: named(text, opener), ...(by && Object.keys(by).length ? { by } : {}) };
}
function exchange(x: unknown, i: number, opener: Seat): CampBanter | null {
  const e = Array.isArray(x) ? { lines: x } : obj(x);
  const lines = all(list((e as Obj | null)?.lines), (l) => line(l, opener));
  if (!e || !lines) return null;
  const temp = (seat: Seat): Id[] | null => {
    const v = (e as Obj)[seat];
    return str(v) ? [String(v)] : (list(v) as Id[] | null);
  };
  const a = temp('a');
  const b = temp('b');
  return { id: str((e as Obj).id) ?? `x${i}`, temps: { ...(a ? { a } : {}), ...(b ? { b } : {}) }, lines };
}

/** The exchanges of a banter set, or null for a shape nobody here knows. */
export function adaptBanter(raw: unknown, opener: Seat): CampBanter[] | null {
  const set = Array.isArray(raw) ? { exchanges: raw as unknown[] } : obj(raw);
  const exchanges = all(list(set?.exchanges) ?? list((set as Obj | null)?.banter), (x, i) => exchange(x, i, opener));
  const id = str((set as Obj | null)?.id) ?? 'banter';
  return exchanges?.map((x) => ({ ...x, id: `${id}:${x.id}` })) ?? null;
}

/** A pack's camp without its banter, or null for a shape nobody here knows. */
export function adaptCamp(raw: unknown, opener: Seat): Omit<Camp, 'banter'> | null {
  const c = obj(raw);
  const id = str(c?.id);
  const vignettes = c && vignettesOf(c, opener);
  return c && id && vignettes ? { id, regionId: str(c.regionId) ?? '', vignettes } : null;
}

/** Where a camp's banter comes from: the set it names, or lines it carries itself. */
export interface CampSource {
  camp(id: Id): unknown;
  banter(id: Id): unknown;
}
export const QUIET_SET = 'banter-quiet-night';

/** The camp behind a stop. Whatever is missing or unknown is replaced by the fallback camp and the quiet set. */
export function readCamp(source: CampSource, campId: Id, opener: Seat, fallback: Omit<Camp, 'banter'>): Camp {
  const raw = source.camp(campId);
  const camp = adaptCamp(raw, opener);
  const own = obj(raw);
  const setId = str(own?.banterSetId);
  const banter = (setId ? adaptBanter(source.banter(setId), opener) : null) ?? (own?.banter !== undefined ? adaptBanter(own.banter, opener) : null);
  if (import.meta.env.DEV && (!camp || !banter)) console.info(`rpg-campfire: "${campId}" ${camp ? 'has no banter this build can read' : 'is not a camp this build can read'}; using the plain one`);
  return { ...(camp ?? { ...fallback, id: campId }), banter: banter ?? adaptBanter(source.banter(QUIET_SET), opener) ?? [] };
}
