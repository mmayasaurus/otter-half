// Scene pages and festivals as rpg-story leaves them, read with care (spec 5.1): a field that is missing or of another
// type makes its part of the screen disappear and nothing else.
import type { CheckBand, Id, MemberId } from '@/kits/rpg-engine';

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj | undefined => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Obj) : undefined);
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown): string | undefined => (typeof x === 'string' && x.trim() !== '' ? x : undefined);
const num = (x: unknown): number | undefined => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);
const strings = (x: unknown): Record<string, string> =>
  Object.fromEntries(Object.entries(obj(x) ?? {}).filter((e): e is [string, string] => str(e[1]) !== undefined));

export interface PageHero { id: string; name: string }
export type How = 'in-sync' | 'sway' | 'coin' | 'alone' | 'solo';
export type PageMark =
  | { k: 'choice'; label: string; by: MemberId }
  | { k: 'cross'; picks: Record<MemberId, Id>; labels: Record<Id, string>; plays: Id; how: How }
  | { k: 'check'; hero: string; paw?: MemberId; band: CheckBand; dice: number[]; kept: [number, number]; total: number };
export interface PullEnd { by?: string; helped: boolean; late?: MemberId }
export interface ScenePageDoc {
  runId: string; sceneId?: Id; title?: string; regionId?: Id; chapterId?: Id; at: number; doneAt?: number;
  cast: PageHero[]; marks: PageMark[]; pull?: [PullEnd, PullEnd]; took: MemberId[];
}
export interface Festival { toasts: Record<MemberId, string>; hasToast: ReadonlySet<MemberId>; star?: string; starBy?: MemberId }

const HOWS: readonly string[] = ['in-sync', 'sway', 'coin', 'alone', 'solo'];
const BANDS: readonly string[] = ['setback', 'mixed', 'clean', 'flourish'];
const die = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= 6;

function mark(x: unknown): PageMark | undefined {
  const m = obj(x);
  if (m?.k === 'choice') {
    const [label, by] = [str(m.label), str(m.by)];
    return label && by ? { k: 'choice', label, by } : undefined;
  }
  if (m?.k === 'cross') {
    const [plays, how] = [str(m.plays), str(m.how)];
    const picks = strings(m.picks);
    return plays && how && HOWS.includes(how) && Object.keys(picks).length > 0
      ? { k: 'cross', picks, labels: strings(m.labels), plays, how: how as How } : undefined;
  }
  if (m?.k === 'check') {
    const [hero, band, total, dice, kept] = [str(m.hero), str(m.band), num(m.total), arr(m.dice).filter(die), arr(m.kept).filter(die)];
    const paw = str(m.paw);
    return hero && band && BANDS.includes(band) && total !== undefined && (dice.length === 2 || dice.length === 3) && kept.length === 2
      ? { k: 'check', hero, band: band as CheckBand, total, dice, kept: [kept[0]!, kept[1]!], ...(paw ? { paw } : {}) } : undefined;
  }
  return undefined;
}

function pullOf(x: unknown): [PullEnd, PullEnd] | undefined {
  const ends = arr(obj(x)?.ends).map((e): PullEnd => {
    const o = obj(e) ?? {};
    const [by, late] = [str(o.by), str(obj(o.late)?.by)];
    return { helped: o.helped === 'fray', ...(by ? { by } : {}), ...(late ? { late } : {}) };
  });
  return ends.length === 2 ? [ends[0]!, ends[1]!] : undefined;
}

/** `id` is the document's own id, which is the run's. */
export function readPage(id: string, data: unknown): ScenePageDoc | undefined {
  const d = obj(data);
  if (!d) return undefined;
  const cast = arr(d.cast).flatMap((h): PageHero[] => {
    const o = obj(h);
    const [hid, name] = [str(o?.id), str(o?.name)];
    return hid && name ? [{ id: hid, name }] : [];
  });
  const [sceneId, title, regionId, chapterId, doneAt, pull] = [str(d.sceneId), str(d.title), str(d.regionId), str(d.chapterId), num(d.doneAt), pullOf(d.pull)];
  return {
    runId: id, at: num(d.at) ?? 0, cast, marks: arr(d.marks).map(mark).filter((m): m is PageMark => m !== undefined),
    took: arr(d.took).filter((t): t is string => typeof t === 'string'),
    ...(sceneId ? { sceneId } : {}), ...(title ? { title } : {}), ...(regionId ? { regionId } : {}), ...(chapterId ? { chapterId } : {}),
    ...(doneAt !== undefined ? { doneAt } : {}), ...(pull ? { pull } : {}),
  };
}

export function readFestival(data: unknown): Festival | undefined {
  const d = obj(data);
  if (!d) return undefined;
  const toasts: Record<MemberId, string> = {};
  for (const [id, t] of Object.entries(obj(d.toasts) ?? {})) if (obj(t)) toasts[id] = str(obj(t)!.text) ?? '';
  const star = obj(d.star);
  const settled = str(obj(star?.settled)?.name);
  const lastOffer = str(obj(arr(star?.offers).at(-1))?.by);
  return { toasts, hasToast: new Set(Object.keys(toasts)), ...(settled ? { star: settled } : {}), ...(lastOffer ? { starBy: lastOffer } : {}) };
}

export const FRAY = 'fray';
const real = (page: ScenePageDoc): MemberId[] => page.cast.map((h) => h.id).filter((id) => id !== FRAY);

/** Both toasts, in seat order, once both are in. Before that there is nothing to know, not even that one exists. */
export function toastsOf(f: Festival | undefined, page: ScenePageDoc): { name: string; text: string }[] | undefined {
  const members = real(page);
  if (!f || members.length === 0 || !members.every((id) => f.hasToast.has(id))) return undefined;
  return page.cast.filter((h) => h.id !== FRAY).map((h) => ({ name: h.name, text: f.toasts[h.id]! }));
}

/** Something at the party is still open for me: my toast, or a star that waits for my word on it. */
export function partyOpen(f: Festival | undefined, page: ScenePageDoc, me: MemberId, star: string | undefined): boolean {
  if (page.pull === undefined || page.doneAt === undefined || !real(page).includes(me)) return false;
  return !f?.hasToast.has(me) || (star === undefined && f.star === undefined && f.starBy !== me);
}
