// One entry, one sentence, for good (spec 4.2). Which line is told depends on the entry alone: never on who reads it,
// on what content is loaded or on the clock. Only names are looked up, and a missing one has a fallback.
import { hash32, type Id, type MemberId } from '@/kits/rpg-engine';
import { cleanName, fmt } from '@/kits/rpg-ui';
import { BANK, type KindLines, type Variant } from '../content/bank';
import type { Facts } from './facts';

/** What the book can look up. Every answer may be missing. */
export interface Names {
  /** Hero names in seat order. */
  a?: string; b?: string;
  member(id: MemberId): string | undefined;
  /** The thing an entry is about: an untangling, a Snarl, a scene, an item, a station, a Knack. */
  thing(f: Facts): string | undefined;
  place(chapterId: Id): string | undefined;
  splice(id: Id): string | undefined;
  skill(id: Id): string | undefined;
  trait(id: Id): string | undefined;
  /** The scene's own Dabble line, when its content is loaded. */
  authored(f: Facts): string | undefined;
}
export const NO_NAMES: Names = {
  member: () => undefined, thing: () => undefined, place: () => undefined, splice: () => undefined, skill: () => undefined,
  trait: () => undefined, authored: () => undefined,
};

const THING: Readonly<Record<Id, string>> = {
  'run.untangle': 'a small tangle', 'run.knotty': 'a large tangle', 'run.snarl': 'a large tangle', 'gift.given': 'something useful',
  'twokey.made': 'something useful', 'station.built': 'the lodge', 'knack.picked': 'a clever trick',
};
export const thingFallback = (kind: Id): string => THING[kind] ?? 'a stop along the line';

/** Tokens a line may use. The test of the bank reads it too. */
export const TOKENS = [
  'who', 'a', 'b', 'thing', 'place', 'rounds', 'miscount', 'pick', 'other', 'splice', 'name', 'level', 'title', 'fish', 'spot', 'n',
] as const;

const AUTHORED = new Set(['run.scene', 'run.tieup']);
/** A run that ended without anything happening is not a win and is not told as one. */
const linesOf = (f: Facts): KindLines => (f.result === 'withdrew' || !Object.hasOwn(BANK, f.kind) ? BANK.generic! : BANK[f.kind]!);

export const eligible = (v: Variant, f: Facts): boolean =>
  (v.needs ?? []).every((k) => f[k] !== undefined) && (v.when?.(f) ?? true) && (v.since ?? 0) <= f.at && f.at < (v.until ?? Infinity);

/** The highest hash wins, so a line added later cannot move the choice between the old ones. */
export function choose(list: readonly Variant[], key: string): Variant | undefined {
  let best: Variant | undefined;
  let top = -1;
  for (const v of list) {
    const h = hash32(`${key}|${v.id}`);
    if (h > top || (h === top && best && v.id < best.id)) [best, top] = [v, h];
  }
  return best;
}
export const variantFor = (f: Facts): Variant => {
  const pick = (lines: KindLines): Variant | undefined => choose(lines.one.filter((v) => eligible(v, f)), f.id);
  return pick(linesOf(f)) ?? pick(BANK.generic!)!;
};

const upperFirst = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** "The Overgrowth" in the middle of a sentence is "the Overgrowth". */
const midway = (s: string): string => s.replace(/^(The|An?)(?= )/, (w) => w.toLowerCase());
const MOVABLE = /(^|[.!?]['’]?\s+)(['‘]?)\{(who|thing|place|a|b)\}/g;
const CLASH = /([.!?…])\./g;

/** Fills a line. Names that open a sentence get their capital, whatever they are. */
export function fill(text: string, f: Facts, names: Names, extra: Record<string, string | number> = {}): string {
  const short = (s: string | undefined): string | undefined => (s === undefined ? undefined : cleanName(s) || undefined);
  const long = (s: string | undefined): string | undefined => (s === undefined ? undefined : cleanName(s, 60) || undefined);
  const flex: Record<string, string> = {
    who: f.by === 'both' ? 'the Tenders' : f.by === 'fray' ? 'Fray' : short(names.member(f.by)) ?? 'a Tender',
    a: short(names.a) ?? 'one Tender', b: short(names.b) ?? 'the other',
    thing: midway(long(names.thing(f)) ?? thingFallback(f.kind)), place: midway(long(names.place(f.chapterId)) ?? 'the Latitudes'),
  };
  const v: Record<string, string | number> = { ...extra };
  for (const [k, s] of Object.entries(flex)) {
    v[k] = s;
    v[upperFirst(k)] = upperFirst(s);
  }
  const put = (k: string, x: string | number | undefined): void => { if (x !== undefined) v[k] = x; };
  put('rounds', f.rounds);
  put('miscount', f.rounds === undefined ? undefined : f.rounds + 1);
  put('pick', long(f.pick)?.replace(/\.$/, ''));
  put('other', long(f.other)?.replace(/\.$/, ''));
  put('splice', f.splice === undefined ? undefined : long(names.splice(f.splice)) ?? 'Splice');
  put('name', short(f.name));
  put('level', f.level);
  put('title', long(f.title));
  put('fish', long(f.fish));
  put('spot', long(f.spot));
  const line = text.replace(MOVABLE, (_all, before: string, quote: string, key: string) => `${before}${quote}{${upperFirst(key)}}`);
  return fmt(line, v, { maxLen: 60 }).replace(CLASH, '$1');
}

/** An authored line may only use what every reader has. */
const authoredFits = (s: string): boolean => [...s.matchAll(/\{([^{}]*)\}/g)].every((m) => ['a', 'b', 'place'].includes(m[1]!));

export function tell(f: Facts, names: Names = NO_NAMES): string {
  if (AUTHORED.has(f.kind) && f.result !== 'withdrew') {
    const own = names.authored(f);
    if (own && authoredFits(own)) return fill(own, f, names);
  }
  return fill(variantFor(f).text, f, names);
}

/** One line for several untanglings, tied to the newest of them. */
export function tellMany(newest: Facts, n: number, names: Names = NO_NAMES): string {
  const many = BANK['run.untangle']!.many!;
  return fill(choose(many.filter((v) => eligible(v, newest)), newest.id)!.text, newest, names, { n });
}
