// What a scene comes to: its chapter, the facts it starts from, the running pips, and what finishRun is told (spec 4.1, 4.3, 4.8).
import { mergeBundles } from '@/kits/rpg-engine';
import type { CheckBand, ChapterDef, HeroStats, PartySnapshot, SceneDef } from '@/kits/rpg-engine';
import { conditionsOf, factKey } from '../script';
import type { Lookup, Script } from '../script';
import { FRAY, PAGE_V, realCast } from '../types';
import type { Bundle, Cast, Id, Mark, MemberId, PageDoc } from '../types';
import { pullers } from './pull';
import type { Step } from './walk';

export const PIPS = { tether: 5, grit: 3 } as const;
export interface Pips { paws: number; grit: number; tether: number }

/** The chapter a scene belongs to. Stored on the page at once, because the campaign moves on. */
export function chapterOf(o: { sceneId: Id; index: Pick<Lookup, 'all' | 'get'>; expeditionChapter?: Id; campaignChapter: Id }): Id {
  const chapters = o.index.all('chapter') as ChapterDef[];
  const own = chapters.find((c) => c.tieupSceneId === o.sceneId || c.festivalSceneId === o.sceneId);
  if (own) return own.id;
  if (o.expeditionChapter) return o.expeditionChapter;
  const region = o.index.get<SceneDef>('scene', o.sceneId)?.regionId;
  return chapters.find((c) => c.regionId === region)?.id ?? o.campaignChapter;
}

export interface FactSources {
  /** Saved flags of a chapter. */
  flags(chapterId: Id): Record<string, number>;
  knacks: readonly Id[]; linesTied: readonly Id[]; bothHere: boolean;
}

/** The value of one flag right now. */
export function factOf(key: string, chapterId: Id, cast: Cast, from: FactSources): number {
  const yes = (v: boolean): number => (v ? 1 : 0);
  const sys = /^sys-([a-z]+)-(.+)$/.exec(key);
  if (sys) {
    const [, what, id] = sys as unknown as [string, string, string];
    if (key === 'sys-both-here') return yes(from.bothHere);
    if (key === 'sys-fray-holding') return yes(cast[1].id === FRAY || cast[0].id === FRAY);
    if (what === 'calling') return yes(cast.some((h) => h.calling === id));
    if (what === 'origin') return yes(cast.some((h) => h.origin === id));
    if (what === 'temper') return yes(cast.some((h) => h.temperaments.includes(id)));
    if (what === 'knack') return yes(from.knacks.includes(id));
    if (what === 'tied') return yes(from.linesTied.includes(id));
    if (what === 'trait') {
      const m = /^(.+)-(\d+)$/.exec(id);
      return yes(Boolean(m && cast.some((h) => (h.traits[m[1] as keyof typeof h.traits] ?? 0) >= Number(m[2]))));
    }
    return 0;
  }
  if (key.startsWith('sys-')) return 0; // sys-unsaid among them (4.12)
  const other = /^([^:]+):(.+)$/.exec(key);
  return (other ? from.flags(other[1]!)[other[2]!] : from.flags(chapterId)[key]) ?? 0;
}

/** Reads every flag the script asks about, once. Zeros are left out: a flag nobody set reads as 0 anyway. */
export function makeFacts(script: Script, chapterId: Id, cast: Cast, from: FactSources): Record<string, number> {
  const out: Record<string, number> = {};
  for (const cond of conditionsOf(script)) {
    const key = factKey(cond, chapterId);
    const value = factOf(key, chapterId, cast, from);
    if (value !== 0) out[key] = value;
  }
  return out;
}

export const newPage = (o: Omit<PageDoc, 'v' | 'marks' | 'took'>): PageDoc => ({ ...o, v: PAGE_V, marks: [], took: [] });

const clamp = (n: number, max: number): number => Math.min(max, Math.max(0, n));

/** The pips after everything on the page, in the order it happened. */
export function ledger(marks: readonly Mark[], start: Pips): Pips {
  const now = { ...start };
  for (const m of marks) {
    if (m.k === 'check') {
      if (m.paw) now.paws = Math.max(0, now.paws - 1);
      if (m.grit) now.grit = clamp(now.grit - 1, PIPS.grit);
      if (m.band === 'setback') now.grit = clamp(now.grit + 1, PIPS.grit);
    } else if (m.k === 'cross' && m.how === 'in-sync') now.tether = clamp(now.tether + 1, PIPS.tether);
  }
  return now;
}

const BANDS: CheckBand[] = ['setback', 'mixed', 'clean', 'flourish'];
const short = (s: string): string => (Array.from(s).length > 60 ? `${Array.from(s).slice(0, 59).join('')}…` : s);

/** What the logbook keeps of a scene: its best check, or the setback when nothing sparkled; otherwise its last decision. */
export function yarnOf(steps: readonly Step[]): Record<string, string | number> {
  const checks = steps.flatMap((s) => (s.k === 'check' ? [s] : []));
  if (checks.length > 0) {
    const best = checks.reduce((x, y) => (BANDS.indexOf(y.mark.band) - BANDS.indexOf(x.mark.band) || y.mark.total - x.mark.total) > 0 ? y : x);
    const setback = checks.find((c) => c.mark.band === 'setback');
    const told = best.mark.band !== 'flourish' && setback ? setback : best;
    const out: Record<string, string | number> = { band: told.mark.band, trait: told.trait, total: told.mark.total };
    if (told.mark.band === 'setback') {
      const line = steps.slice(steps.indexOf(told) + 1).find((s) => s.k === 'line');
      if (line?.k === 'line') out.line = short(line.text);
    } else {
      const pick = lastPick(steps);
      if (pick) out.pick = short(pick.label);
    }
    return out;
  }
  const pick = lastPick(steps);
  return pick ? { pick: short(pick.label), how: pick.how, ...(pick.other ? { other: short(pick.other) } : {}) } : {};
}
function lastPick(steps: readonly Step[]): { label: string; how: string; other?: string } | undefined {
  const last = steps.filter((s) => s.k === 'choice' || s.k === 'cross').at(-1);
  if (last?.k === 'choice') return { label: last.mark.label, how: 'choice' };
  if (last?.k !== 'cross') return undefined;
  const { labels, plays, picks, how } = last.mark;
  const other = Object.values(picks).find((id) => id !== plays);
  return { label: labels[plays] ?? plays, how, ...(other ? { other: labels[other] ?? other } : {}) };
}

export interface Outcome { bundle: Bundle; flags: Record<string, number>; result: string; took: MemberId[]; yarn: Record<string, string | number>; expedition?: Pips }

/** Members who did anything on this page. */
export function handsOn(page: PageDoc): MemberId[] {
  const out = new Set<MemberId>();
  for (const m of page.marks) {
    if (m.k === 'cross') Object.keys(m.picks).forEach((id) => out.add(id));
    else out.add(m.by);
    if (m.k === 'check' && m.paw) out.add(m.paw);
  }
  for (const v of Object.values(page.votes ?? {})) (v.nods ?? []).forEach((id) => out.add(id));
  pullers(page.pull).forEach((id) => out.add(id));
  out.delete(FRAY);
  return [...out];
}

/**
 * Everything finishRun needs. `steps` is the walk so far; what lies after the knot is not the run's to pay. The flags are
 * apart from the bundle, for the caller to write into the page's own chapter.
 */
export function outcome(o: { page: PageDoc; steps: readonly Step[]; present: readonly MemberId[]; start?: Pips; tieup: boolean }): Outcome {
  const paid = o.steps.filter((s) => !s.after);
  let bundle: Bundle = {};
  let flags: Record<string, number> = {};
  for (const s of paid) {
    if (s.k === 'parcel') bundle = mergeBundles(bundle, s.bundle);
    if (s.k !== 'choice' && s.k !== 'cross') continue;
    if (s.option?.give) bundle = mergeBundles(bundle, s.option.give);
    flags = { ...flags, ...optionFlags(s) };
  }
  if (bundle.flags) {
    const { flags: given, ...rest } = bundle;
    // a decision has the last word over a note
    flags = { ...given, ...flags };
    bundle = rest;
  }
  const real = realCast(o.page.cast);
  const joined = o.present.filter((id) => !real.includes(id)); // a partner who came aboard while the page was open
  const knot = o.tieup && o.page.pull !== undefined;
  const took = knot ? pullers(o.page.pull) : [...real, ...joined].filter((id) => o.present.includes(id) || handsOn(o.page).includes(id));
  return {
    bundle, flags, took, yarn: yarnOf(paid), result: o.tieup ? 'tied' : 'done',
    ...(o.start ? { expedition: ledger(o.page.marks, o.start) } : {}),
  };
}

export const optionFlags = (s: Extract<Step, { k: 'choice' | 'cross' }>): Record<string, number> =>
  Object.fromEntries((s.option?.set ?? []).map((x) => [x.flag, x.n ?? 1]));

/** Traits and bonuses of one hero, frozen for the page. */
export const plusOf = (stats: HeroStats | undefined, bonus: (stats: HeroStats, trait: keyof HeroStats['traits'], paw: boolean) => number): Record<keyof HeroStats['traits'], [number, number]> => {
  const of = (t: keyof HeroStats['traits']): [number, number] => (stats ? [bonus(stats, t, false), bonus(stats, t, true)] : [0, 0]);
  return { brawn: of('brawn'), finesse: of('finesse'), wits: of('wits'), heart: of('heart') };
};

/** The two heroes as they stand now. A snapshot's own ids are its seats; a page names its heroes by their member. */
export function castOf(party: Pick<PartySnapshot, 'heroes'> | undefined, bonus: Parameters<typeof plusOf>[1]): Cast | null {
  if (party?.heroes.length !== 2) return null;
  return party.heroes.map(({ build, stats }) => ({
    id: build.memberId, name: build.name, calling: build.calling, origin: build.origin, temperaments: build.temperaments, traits: { ...build.traits }, plus: plusOf(stats, bonus),
  })) as Cast;
}
