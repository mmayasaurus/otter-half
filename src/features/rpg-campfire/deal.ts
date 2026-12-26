// What tonight's fire holds: the vignette, the banter and the Kettle's question. Pure: the same inputs, the same night.
import { rollInt, rollKey } from '@/kits/rpg-engine';
import type { FlagCond, Id } from '@/kits/rpg-engine';
import { DOC_V } from './types';
import type { AnswerDoc, Camp, CampBanter, CampVignette, Depth, Form, LiveDepth, NightDoc, NightPrompt, PromptDef, Seat, SpokenLine } from './types';

export const DAY = 24 * 60 * 60 * 1000;
export const RETURN_AFTER = 90 * DAY;
export const MAX_SWAPS = 2;
export const MAX_BANTER = 6;
const FIRST_SPARKS = 3;
/** These need a second person who can type. */
const TWO_SIDED: ReadonlySet<Form> = new Set(['guess', 'co-written', 'naming']);

export interface DealInput {
  seed: string; runId: string; kind: NightDoc['kind']; now: number;
  chapterId: Id; regionId: Id;
  /** null: no camp to show, only the Kettle. */
  camp: Camp | null;
  heroes: Record<Seat, { name: string; temps: readonly Id[] }>;
  /** The seat Fray keeps, when there is no second Tender. */
  fray: Seat | null;
  /** Fray never says a word: these replace the pack's banter while it sits in. */
  frayBanter: CampBanter[];
  /** Every other night, in any order. */
  past: readonly NightDoc[];
  answers: readonly AnswerDoc[];
  depth: LiveDepth;
  flag(name: string, chapterId?: Id): number | undefined;
  lodgers: readonly Id[];
  /** This module's bank plus the chapter's own prompts. */
  prompts: readonly PromptDef[];
  /** Fills in names; null when a text asks for something nobody has. */
  say(text: string, names: { a: string; b: string }): string | null;
}

export function effectiveKettle(mine: Depth | undefined, theirs: Depth | undefined): LiveDepth {
  return (mine ?? 'embers') === 'sparks' || (theirs ?? 'embers') === 'sparks' ? 'sparks' : 'embers';
}

export function holds(cond: FlagCond, flag: DealInput['flag']): boolean {
  const have = flag(cond.flag, cond.chapterId) ?? 0;
  switch (cond.op) {
    case 'set': return have !== 0;
    case 'unset': return have === 0;
    case 'eq': return have === (cond.n ?? 1);
    case 'gte': return have >= (cond.n ?? 1);
    case 'lt': return have < (cond.n ?? 1);
  }
}

const inOrder = (nights: readonly NightDoc[]): NightDoc[] =>
  [...nights].sort((x, y) => x.openedAt - y.openedAt || (x.runId < y.runId ? -1 : 1));

type Choose = <T>(what: string, from: readonly T[]) => T | undefined;
const picker = (d: Pick<DealInput, 'seed' | 'runId'>, n = 0): Choose => (what, from) => from[rollInt(d.seed, rollKey('camp', d.runId, n, what, 'pick'), from.length)];

/** About one camp in twelve, Fray does not make it to the end. */
export const fraySnores = (seed: string, runId: string): boolean => rollInt(seed, rollKey('camp', runId, 0, 'fray', 'pick'), 12) === 0;

function dealVignette(d: DealInput, past: NightDoc[], pick: Choose): NightDoc['vignette'] {
  if (!d.camp) return null;
  const names = { a: d.heroes.a.name, b: d.heroes.b.name };
  const idOf = (v: CampVignette): string => `${d.camp!.id}:${v.id}`;
  const fits = d.camp.vignettes.filter((v) => (v.if ?? []).every((c) => holds(c, d.flag)) && (!v.lodger || d.lodgers.includes(v.lodger)))
    .flatMap((v) => { const text = d.say(v.text, names); return text ? [{ id: idOf(v), text }] : []; });
  const seen = past.flatMap((n) => (n.vignette ? [n.vignette.id] : []));
  const fresh = fits.filter((v) => !seen.includes(v.id));
  const last = [...seen].reverse().find((id) => fits.some((v) => v.id === id));
  const again = fits.filter((v) => v.id !== last);
  return pick('vignette', fresh.length ? fresh : again.length ? again : fits) ?? null;
}

/** Packs write one exchange several ways for different Temperaments. Those share a line, so having heard one counts for all. */
export function kinOf(banter: readonly CampBanter[]): Map<string, number> {
  const byLine = new Map<string, number>();
  const out = new Map<string, number>();
  banter.forEach((x, i) => {
    const texts = x.lines.map((l) => l.text).filter((t) => t.length > 14);
    const kin = texts.map((t) => byLine.get(t)).find((k) => k !== undefined) ?? i;
    for (const t of texts) if (!byLine.has(t)) byLine.set(t, kin);
    out.set(x.id, kin);
  });
  return out;
}

function dealBanter(d: DealInput, past: NightDoc[], pick: Choose): NightDoc['banter'] {
  if (!d.camp) return null;
  const names = { a: d.heroes.a.name, b: d.heroes.b.name };
  const pool = d.fray ? d.frayBanter : d.camp.banter;
  const spoken = (x: CampBanter): SpokenLine[] | null => {
    const lines = x.lines.slice(0, MAX_BANTER).map(({ who, text, by }) => {
      const variant = d.heroes[who].temps.map((t) => by?.[t]).find((t) => t !== undefined);
      return { who, text: d.say(variant ?? text, names) };
    });
    return lines.every((l) => l.text) ? (lines as SpokenLine[]) : null;
  };
  // in the solo set `a` is the one Tender there is, wherever they sit
  const seated = (lines: SpokenLine[]): SpokenLine[] => (d.fray === 'a' ? lines.map((l) => ({ ...l, who: l.who === 'a' ? 'b' : 'a' })) : lines);
  const kin = kinOf(pool);
  const heard = past.flatMap((n) => (n.banter ? [n.banter.id] : []));
  const heardKin = new Set(heard.map((id) => kin.get(id)));
  const match = (x: CampBanter, seat: Seat): number => (x.temps[seat] ? (x.temps[seat].some((t) => d.heroes[seat].temps.includes(t)) ? 1 : -9) : 0);
  const all = pool.flatMap((x) => { const lines = spoken(x); return lines ? [{ id: x.id, lines: seated(lines), score: match(x, 'a') + match(x, 'b') }] : []; });
  const suits = all.some((x) => x.score >= 0) ? all.filter((x) => x.score >= 0) : all;
  const fresh = suits.filter((x) => !heardKin.has(kin.get(x.id)));
  const unheard = suits.filter((x) => !heard.includes(x.id));
  const from = [fresh, unheard, suits.filter((x) => x.id !== heard[heard.length - 1]), suits].find((s) => s.length) ?? [];
  const top = Math.max(...from.map((x) => x.score));
  const chosen = pick('banter', from.filter((x) => x.score === top));
  return chosen ? { id: chosen.id, lines: chosen.lines } : null;
}

const byId = (x: PromptDef, y: PromptDef): number => (x.id < y.id ? -1 : 1);

/** The Kettle's question. `setAside`: swapped away tonight. */
export function dealPrompt(d: DealInput, setAside: readonly Id[]): NightPrompt {
  const past = inOrder(d.past.filter((n) => n.runId !== d.runId));
  const pick = picker(d, setAside.length);
  const answers = d.answers.filter((x) => x.runId !== d.runId);
  const lastAnswer = new Map<Id, number>();
  for (const x of answers) lastAnswer.set(x.promptId, Math.max(lastAnswer.get(x.promptId) ?? 0, x.sealedAt));
  const answeredNights = new Set(answers.map((x) => x.runId));

  const young = past.length < FIRST_SPARKS;
  const permitted: LiveDepth[] = d.depth === 'sparks' || young ? ['sparks'] : ['sparks', 'embers'];
  const answered = past.filter((n) => answeredNights.has(n.runId)).length;
  const tonight: LiveDepth = permitted.length > 1 && answered % 2 === 1 ? 'embers' : 'sparks';

  const bank = d.prompts.filter((p) => (permitted as Depth[]).includes(p.depth) && !setAside.includes(p.id) && !(d.fray && TWO_SIDED.has(p.form))).sort(byId);
  const unused = bank.filter((p) => !lastAnswer.has(p.id));
  const at = (depth: LiveDepth): PromptDef[] => unused.filter((p) => p.depth === depth);
  const pool = at(tonight).length ? at(tonight) : unused;

  if (pool.length) {
    /** Narrow, unless that leaves nothing. */
    const prefer = (from: PromptDef[], ok: (p: PromptDef) => boolean): PromptDef[] => { const some = from.filter(ok); return some.length ? some : from; };
    // a question that was passed may come again, but not while there is one nobody has seen
    const seen = new Set(past.map((n) => n.prompt.id));
    const unseen = prefer(pool, (p) => !seen.has(p.id));
    const recent = past.slice(-2).map((n) => n.prompt.form);
    // every second night belongs to the chapter while it has a question left, whichever depth's turn it is
    const local = past.length % 2 === 1 ? unused.filter((p) => p.id.startsWith(`${d.chapterId}-`) && !seen.has(p.id)) : [];
    const from = local.length ? prefer(local, (p) => p.depth === tonight) : prefer(unseen, (p) => !recent.includes(p.form));
    return { ...pick('prompt', from)!, round: 1 };
  }

  // everything has been answered: an old question comes back
  const oldest = [...(bank.length ? bank : [...d.prompts].sort(byId))].sort((x, y) => (lastAnswer.get(x.id) ?? 0) - (lastAnswer.get(y.id) ?? 0) || byId(x, y))[0]!;
  const rounds = past.filter((n) => n.prompt.id === oldest.id).map((n) => n.prompt.round);
  const longAgo = d.now - (lastAnswer.get(oldest.id) ?? d.now) >= RETURN_AFTER;
  return { ...oldest, round: longAgo ? Math.max(1, ...rounds) + 1 : 1 };
}

export function dealNight(d: DealInput): NightDoc {
  const past = inOrder(d.past.filter((n) => n.runId !== d.runId));
  const pick = picker(d);
  return {
    v: DOC_V, runId: d.runId, kind: d.kind, chapterId: d.chapterId, regionId: d.regionId, openedAt: d.now,
    heroes: { a: d.heroes.a.name, b: d.heroes.b.name },
    vignette: dealVignette(d, past, pick), banter: dealBanter(d, past, pick),
    prompt: dealPrompt(d, []), setAside: [],
  };
}
