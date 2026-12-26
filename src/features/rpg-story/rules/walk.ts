// Replays a scene from its page (spec 4.4). Pure: the same script and page give the same steps on both phones.
import { hash32, rollKey } from '@/kits/rpg-engine';
import type { FlagCond, Option } from '@/kits/rpg-engine';
import { cleanName, fmt } from '@/kits/rpg-ui';
import { SAME_WAY, STRINGS } from '../strings';
import { factKey, hasThings } from '../script';
import type { SBeat, SBeatOf, Script } from '../script';
import { FRAY, realCast, seatIn, seatIndex, visitKey } from '../types';
import type { Bundle, Cast, CastHero, CheckMark, ChoiceMark, CrossMark, Id, Mark, PageDoc, PullState, Seat } from '../types';

export const MAX_BEATS = 300;
export const MAX_MARKS = 40;
export const MAX_OPTIONS = 4;

/** What the replay cannot read from the page itself. Both are the same on both phones. */
export interface WalkContext {
  banter(setId: Id, key: string): { who: Seat; text: string }[];
  /** This chapter's star, once it has a name. */
  star?: string;
}

interface StepBase { key: string; beat: Id; visit: number; /** After the knot: paid beat by beat, not by the run. */ after: boolean }
export type Step = StepBase & (
  | { k: 'line'; who: Id; text: string; spotlight?: Seat }
  | { k: 'parcel'; bundle: Bundle }
  | { k: 'choice'; mark: Mark & ChoiceMark; option?: Option }
  | { k: 'cross'; mark: Mark & CrossMark; option?: Option }
  | { k: 'check'; mark: Mark & CheckMark; trait: SBeatOf<'check'>['trait'] }
  | { k: 'pull'; pull: PullState; pullId: Id }
  | { k: 'toast' } | { k: 'name'; what: 'star' | 'legend' | 'guest-room' }
);
export type StepOf<K extends Step['k']> = Extract<Step, { k: K }>;

export interface Gate {
  /** `newer`: this page holds a decision this build cannot read. */
  k: 'choice' | 'crossroads' | 'check' | 'pull' | 'newer';
  key: string; beat: SBeat; visit: number; facts: Record<string, number>; after: boolean;
}
export interface Walk { steps: Step[]; gate?: Gate; ended: boolean; error?: 'section' | 'loop'; facts: Record<string, number> }

// ----- conditions and options ----------------------------------------------------------------------------------------

export function holds(cond: FlagCond, facts: Record<string, number>, chapterId: Id): boolean {
  const v = facts[factKey(cond, chapterId)] ?? 0;
  const n = cond.n ?? 1;
  switch (cond.op) {
    case 'set': return v > 0;
    case 'unset': return v <= 0;
    case 'eq': return v === n;
    case 'gte': return v >= n;
    case 'lt': return v < n;
    default: return false;
  }
}
const allHold = (conds: FlagCond[] | undefined, facts: Record<string, number>, chapterId: Id): boolean =>
  (conds ?? []).every((c) => holds(c, facts, chapterId));

export function qualifies(needs: NonNullable<Option['needs']>, hero: CastHero): boolean {
  if (needs.calling && hero.calling !== needs.calling) return false;
  if (needs.origin && hero.origin !== needs.origin) return false;
  if (needs.trait && hero.traits[needs.trait] < (needs.atLeast ?? 1)) return false;
  // every Trait of Fray's is 1, so a "highest Trait" would be all of them
  if (needs.topTrait && (hero.id === FRAY || hero.traits[needs.topTrait] < Math.max(...Object.values(hero.traits)))) return false;
  return true;
}

export interface ShownOption { option: Option; /** Whose Calling, Trait or origin opens it. */ hero?: Seat }

/**
 * The options one phone shows. `seat` limits gated options to that hero (a Crossroads); null asks for either (a choice).
 * At least two when the scene has two, at most four, in the authored order.
 */
export function optionsFor(options: Option[], facts: Record<string, number>, chapterId: Id, cast: Cast, seat: Seat | null): ShownOption[] {
  const open = options.filter((o) => allHold(o.if, facts, chapterId));
  const seats: Seat[] = seat ? [seat] : ['a', 'b'];
  const gated = (o: Option): Seat | undefined => (o.needs ? seats.find((s) => qualifies(o.needs!, cast[seatIndex(s)])) : undefined);
  let shown: ShownOption[] = open.flatMap((o): ShownOption[] => {
    if (!o.needs) return [{ option: o }];
    const hero = gated(o);
    return hero ? [{ option: o, hero }] : [];
  });
  const enough = Math.min(2, options.length);
  for (const pool of [open, options]) {
    for (const o of pool) if (shown.length < enough && !shown.some((s) => s.option.id === o.id)) shown.push({ option: o });
  }
  if (shown.length > MAX_OPTIONS) {
    const keep = new Set([...shown.filter((s) => !s.option.needs), ...shown.filter((s) => s.option.needs)].slice(0, MAX_OPTIONS));
    shown = shown.filter((s) => keep.has(s));
  }
  return shown.sort((x, y) => options.indexOf(x.option) - options.indexOf(y.option));
}

/** Which hero a spotlight falls on: the higher Trait, and a fixed toss when level. */
export function spotlightSeat(beat: Pick<SBeatOf<'spotlight'>, 'id' | 'trait' | 'atLeast'>, cast: Cast, runId: string): Seat | null {
  const [a, b] = [cast[0].traits[beat.trait], cast[1].traits[beat.trait]];
  if (Math.max(a, b) < beat.atLeast) return null;
  if (a !== b) return a > b ? 'a' : 'b';
  return hash32(runId + beat.id) % 2 === 0 ? 'a' : 'b';
}

// ----- words ---------------------------------------------------------------------------------------------------------

export const seatName = (cast: Cast, seat: Seat): string => cleanName(cast[seatIndex(seat)].name) || STRINGS.somebody;
export const heroName = (cast: Cast, id: Id): string | undefined => {
  const seat = seatIn(cast, id);
  return seat ? seatName(cast, seat) : undefined;
};

/** `fmt`, but a content mistake never reaches a reader as braces and never stops a scene. */
export function speak(template: string, values: Record<string, string>): string {
  if (!template.includes('{')) return template;
  try {
    return fmt(template, values);
  } catch {
    return template.replace(/\{([^{}']*)('s)?\}/g, (_, key: string, own?: string) => (values[key] ?? STRINGS.somebody) + (own ?? ''));
  }
}

export function tokensOf(page: Pick<PageDoc, 'cast' | 'openedBy'>, o: { lead?: Id; hero?: Seat; star?: string } = {}): Record<string, string> {
  const { cast } = page;
  const p = seatIn(cast, page.openedBy) ?? 'a';
  const q: Seat = p === 'a' ? 'b' : 'a';
  const hero = o.hero ?? p;
  return {
    a: seatName(cast, 'a'), b: seatName(cast, 'b'), p: seatName(cast, p), q: seatName(cast, q),
    hero: seatName(cast, hero), other: seatName(cast, hero === 'a' ? 'b' : 'a'),
    lead: (o.lead && heroName(cast, o.lead)) || seatName(cast, p), star: cleanName(o.star ?? '') || STRINGS.starless,
  };
}

/** Who a finished decision is remembered by, for `{lead}`. */
const leadOf = (mark: Mark): Id | undefined => {
  if (mark.k === 'choice') return mark.by;
  if (mark.k === 'check') return mark.hero;
  return Object.keys(mark.picks).sort().find((id) => mark.picks[id] === mark.plays);
};
export { SAME_WAY };

// ----- the walk ------------------------------------------------------------------------------------------------------

export const pullDone = (pull: PullState | undefined, beat: Id): boolean =>
  pull?.beat === beat && pull.ends[0].doneAt !== undefined && pull.ends[1].doneAt !== undefined;

export function walk(script: Script, page: PageDoc, ctx: WalkContext): Walk {
  const steps: Step[] = [];
  const facts = { ...page.facts };
  const visits = new Map<Id, number>();
  const marks = new Map<string, Mark>();
  for (const m of page.marks) if (!marks.has(visitKey(m.beat, m.visit))) marks.set(visitKey(m.beat, m.visit), m);
  let section = script.start;
  let at = 0;
  let after = false;
  let festival = false;
  let lead: Id | undefined;
  let beats = 0;
  const stop = (error: 'section' | 'loop'): Walk => ({ steps, ended: false, error, facts });

  for (;;) {
    const list = script.sections[section];
    if (!list) return stop('section');
    const b = list[at++];
    if (!b) {
      if (!script.festival || festival) return { steps, ended: true, facts };
      festival = true;
      [section, at] = [script.festival, 0];
      continue;
    }
    if (++beats > MAX_BEATS || page.marks.length > MAX_MARKS) return stop('loop');
    if (!allHold(b.if, facts, page.chapterId)) continue;
    const visit = visits.get(b.id) ?? 0;
    visits.set(b.id, visit + 1);
    const key = visitKey(b.id, visit);
    const base = { key, beat: b.id, visit, after };
    const say = (text: string, hero?: Seat): string => speak(text, tokensOf(page, { lead, hero, star: ctx.star }));
    const mark = marks.get(key);
    const gate = (k: Gate['k']): Walk => ({ steps, gate: { k, key, beat: b, visit, facts: { ...facts }, after }, ended: false, facts });
    let to: Id | undefined;

    switch (b.k) {
      case 'goto': to = b.to; break;
      case 'line': steps.push({ ...base, k: 'line', who: b.who, text: say(b.text) }); break;
      case 'banter':
        ctx.banter(b.setId, rollKey('scene', page.runId, 0, 'party', 'pick', b.ord)).forEach((l, i) => {
          steps.push({ ...base, key: `${key}.${i}`, k: 'line', who: `hero-${l.who}`, text: say(l.text, l.who) });
        });
        break;
      case 'spotlight': {
        const seat = spotlightSeat(b, page.cast, page.runId);
        if (seat) steps.push({ ...base, k: 'line', who: 'narrator', text: say(b.text, seat), spotlight: seat });
        break;
      }
      case 'give': steps.push({ ...base, k: 'parcel', bundle: b.bundle }); break;
      case 'choice':
      case 'crossroads': {
        if (!mark) return gate(b.k);
        // a Crossroads with Fray is decided like a choice, so either kind of mark can stand here
        if (mark.k !== 'choice' && mark.k !== 'cross') return gate('newer');
        const pick = mark.k === 'choice' ? mark.pick : mark.plays;
        const option = b.options.find((o) => o.id === pick) ?? b.options[0];
        if (mark.k === 'choice') steps.push({ ...base, k: 'choice', mark, option });
        else steps.push({ ...base, k: 'cross', mark, option });
        lead = leadOf(mark);
        for (const s of option?.set ?? []) facts[s.flag] = s.n ?? 1;
        to = option?.to;
        break;
      }
      case 'check': {
        if (!mark) return gate('check');
        if (mark.k !== 'check' || !['setback', 'mixed', 'clean', 'flourish'].includes(mark.band)) return gate('newer');
        steps.push({ ...base, k: 'check', mark, trait: b.trait });
        lead = leadOf(mark);
        to = mark.band === 'flourish' ? b.flourish ?? b.clean : b[mark.band];
        break;
      }
      case 'pull':
        if (!pullDone(page.pull, b.id)) return gate('pull');
        steps.push({ ...base, k: 'pull', pull: page.pull!, pullId: b.pullId });
        after = true;
        break;
      case 'toast': steps.push({ ...base, k: 'toast' }); break;
      case 'name': steps.push({ ...base, k: 'name', what: b.what }); break;
      case 'pick': steps.push({ ...base, k: 'line', who: 'dabble', text: STRINGS.bunk }); break;
      case 'unsaid': break; // sys-unsaid stays 0, which sends every script to its gentle alternate
    }
    if (to !== undefined) [section, at] = [to, 0];
  }
}

/** A parcel worth a card: one that only sets a flag is nobody's business. */
export const isParcel = (step: Step): step is StepOf<'parcel'> => step.k === 'parcel' && hasThings(step.bundle);
/** The steps a reader sees. */
export const readable = (steps: Step[]): Step[] => steps.filter((s) => s.k !== 'parcel' || isParcel(s));
export const isDecision = (s: Step): boolean => s.k === 'choice' || s.k === 'cross' || s.k === 'check' || s.k === 'pull';
export { realCast };
