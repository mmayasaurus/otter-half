// The dealer (spec sections 4.4-4.8). Pure: everything it knows arrives as arguments (prompts, options, a
// DealInput snapshot, a seed), so the same inputs always give the same cards on both phones.
import { allowed, dealCap, isSession } from './consent';
import { addDays, dayFromNumber, isoWeekKey, weekday } from './days';
import { DAY_MS, SHOWN_DAYS, pickEchoFrom } from './echo';
import { seeded } from './seeded';
import { FORMS_V1 } from './text';
import { TOPICS } from './topics';
import type {
  AnswerForm, CardRole, CustomPrompt, DealInput, DealOptions, DealtCardData, Depth, LocalDay, Pack, Prompt,
  SessionOptions, Setting, TopicTag,
} from './types';

export { DAY_MS, SHOWN_DAYS };
export const PASSED_DAYS = 45;          // a swapped-away prompt may return after this long
export const CUSTOM_PASSED_DAYS = 30;   // a swapped-away couple-written prompt rejoins the queue after this long
export const FALLBACK_DECK = 'deck-low-tide';

export interface Pool { packs: readonly Pack[]; prompts: readonly Prompt[] }
export type Freshness = 'fresh' | 'passed' | 'stale';
export type Seen = DealInput['seen'];

export function settingOf(opts: Pick<DealOptions, 'setting' | 'apart'>): Setting {
  return opts.setting ?? (opts.apart ? 'apart' : 'any');
}

/** The pack ids a deal draws from: opts.packs, or every pack of opts.kind. */
export function packIdsOf(opts: Pick<DealOptions, 'kind' | 'packs'>, packs: readonly Pack[]): string[] {
  if (opts.packs && opts.packs.length > 0) return opts.packs.slice();
  if (opts.kind) return packs.filter((p) => p.kind === opts.kind).map((p) => p.id);
  return [];
}

export function freshness(id: string, seen: Seen, now: number): Freshness {
  const entry = seen[id];
  if (!entry) return 'fresh';
  const age = now - entry.at;
  if (entry.kind === 'passed') return age >= PASSED_DAYS * DAY_MS ? 'fresh' : 'passed';
  return age >= SHOWN_DAYS * DAY_MS ? 'fresh' : 'stale';
}

/** The seven rules of spec section 4.4. */
export function isEligible(
  p: Prompt, opts: DealOptions, input: Pick<DealInput, 'topicsOn' | 'myMutes' | 'retired'>, cap: Depth,
  packIds: readonly string[],
): boolean {
  if (!packIds.includes(p.pack)) return false;
  if (p.depth > cap) return false;
  if (!(opts.forms ?? FORMS_V1).includes(p.form)) return false;
  if (!allowed(p, { cap, topicsOn: input.topicsOn, mutes: input.myMutes, retired: input.retired })) return false;
  if (opts.exclude?.includes(p.id)) return false;
  const setting = settingOf(opts);
  if (setting === 'apart' && !p.apartOk) return false;
  if (setting === 'same-room' && !p.sameRoomOk) return false;
  if (p.text.includes('{memory}') && !(opts.vars?.memory && opts.vars.memory.trim())) return false;
  return true;
}

export function eligiblePrompts(pool: Pool, opts: DealOptions, input: DealInput, cap: Depth): Prompt[] {
  const packIds = packIdsOf(opts, pool.packs);
  return pool.prompts.filter((p) => isEligible(p, opts, input, cap, packIds))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function depthOrder(target: number | undefined, cap: number, downOnly: boolean): number[][] {
  if (target === undefined) return [Array.from({ length: cap }, (_, i) => i + 1)];
  const t = Math.max(1, Math.min(target, cap));
  const order: number[][] = [];
  for (let d = t; d >= 1; d--) order.push([d]);
  if (!downOnly) for (let d = t + 1; d <= cap; d++) order.push([d]);
  return order;
}

export interface PickSpec {
  seed: string;
  now: number;
  seen: Seen;
  cap: number;                          // highest depth searched
  target?: number;                      // preferred depth
  downOnly?: boolean;                   // session positions and swaps never search above the target
  avoidForm?: AnswerForm;               // soft
  prefer?(p: Prompt): boolean;          // soft: keep only these when any exist
  tiers?: readonly ('fresh' | 'passed' | 'recycled')[];
}

/** Section 4.5. `candidates` must already be eligible and sorted by id. */
export function pickOne(candidates: readonly Prompt[], spec: PickSpec): { prompt: Prompt; recycled: boolean } | null {
  const tiers = spec.tiers ?? ['fresh', 'passed', 'recycled'];
  const groups = depthOrder(spec.target, spec.cap, spec.downOnly === true);
  const state = new Map<string, Freshness>();
  for (const p of candidates) state.set(p.id, freshness(p.id, spec.seen, spec.now));
  for (const tier of tiers) {
    for (const depths of groups) {
      let list = candidates.filter((p) => depths.includes(p.depth) && state.get(p.id) === (tier === 'recycled' ? 'stale' : tier));
      if (list.length === 0) continue;
      if (tier === 'recycled') {
        const keep = Math.max(5, Math.ceil(list.length * 0.2));
        list = list.slice()
          .sort((a, b) => ((spec.seen[a.id]?.at ?? 0) - (spec.seen[b.id]?.at ?? 0)) || (a.id < b.id ? -1 : 1))
          .slice(0, keep)
          .sort((a, b) => (a.id < b.id ? -1 : 1));
      }
      if (spec.prefer) {
        const liked = list.filter(spec.prefer);
        if (liked.length > 0) list = liked;
      }
      if (spec.avoidForm) {
        const other = list.filter((p) => p.form !== spec.avoidForm);
        if (other.length > 0) list = other;
      }
      return { prompt: seeded(spec.seed).pick(list), recycled: tier === 'recycled' };
    }
  }
  return null;
}

// ── daily deals (section 4.6) ────────────────────────────────────────────────

export interface WeekPlan { swimDay: number; echoDay: number; customDays: number[] }

/** Spreads the special days of one ISO week. Weekday indexes are Monday = 0 … Sunday = 6. */
export function weekPlan(spaceId: string, weekKey: string, manyCustomWaiting = false): WeekPlan {
  const s = seeded(`${spaceId}:${weekKey}`).shuffle([0, 1, 2, 3, 4, 5, 6]);
  return {
    swimDay: s[0]!, echoDay: s[1]!,
    customDays: manyCustomWaiting ? [s[2]!, s[3]!, s[4]!, s[5]!] : [s[2]!, s[3]!],
  };
}

export function customAsPrompt(c: CustomPrompt): Prompt {
  return {
    id: `cu.${c.id}`, text: c.text, depth: c.depth, form: 'text', topics: c.topics.slice(0, 2), pack: 'custom',
    secs: c.depth === 1 ? 45 : c.depth === 2 ? 75 : 120, apartOk: true, sameRoomOk: true,
    askMore: ['What made you think of that?', "What's the story there?"],
    ...(c.depth <= 2 ? { echoable: true } : {}),
  };
}

/** Unused, undeleted custom prompts that may be dealt right now, oldest first. */
export function eligibleCustom(input: DealInput, cap: Depth, exclude: readonly string[] = []): CustomPrompt[] {
  return input.custom
    .filter((c) => c.usedAt === undefined
      && c.depth <= cap
      && (c.depth < 3 || input.effective >= 3)
      && (c.passedAt === undefined || input.now - c.passedAt >= CUSTOM_PASSED_DAYS * DAY_MS)
      && !exclude.includes(`cu.${c.id}`)
      && c.topics.every((t) => input.topicsOn.includes(t) && !input.myMutes.includes(t)))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export interface Dealt { cards: DealtCardData[]; cap: Depth; recycled: boolean }

function packCard(prompt: Prompt, role?: CardRole, vars?: { memory?: string }): DealtCardData {
  const usesMemory = prompt.text.includes('{memory}') && vars?.memory;
  return { prompt, source: 'pack', ...(role ? { role } : {}), ...(usesMemory ? { vars: { memory: vars!.memory } } : {}) };
}

export function isSwimDay(input: Pick<DealInput, 'spaceId'>, day: LocalDay): boolean {
  return weekPlan(input.spaceId, isoWeekKey(day)).swimDay === weekday(day);
}

/** The pack lane of a daily deal: Swim only on the Swim day and only fresh; otherwise Splash 60% / Wade 40%. */
function dailyPackPick(
  pool: Pool, opts: DealOptions, input: DealInput, cap: Depth, day: LocalDay, seed: string, extra?: Partial<PickSpec>,
  filter?: (p: Prompt) => boolean,
): { prompt: Prompt; recycled: boolean } | null {
  const all = eligiblePrompts(pool, opts, input, cap);
  const candidates = filter ? all.filter(filter) : all;
  const base = { seed, now: input.now, seen: input.seen, avoidForm: opts.avoidForm, ...extra };
  if (cap >= 3 && isSwimDay(input, day)) {
    const swim = pickOne(candidates.filter((p) => p.depth === 3), { ...base, cap: 3, target: 3, downOnly: true, tiers: ['fresh'] });
    if (swim) return swim;
  }
  const shallow = Math.min(cap, 2);
  const target = shallow === 1 ? 1 : seeded(`${seed}/depth`).next() < 0.6 ? 1 : 2;
  return pickOne(candidates.filter((p) => p.depth <= shallow), { ...base, cap: shallow, target });
}

/** One daily card for `day` (the slot's day): custom lane, then echo lane, then pack lane. */
export function dealDaily(pool: Pool, opts: DealOptions, input: DealInput, day: LocalDay = input.today): Dealt {
  const cap = dealCap(opts, { ...input, today: day });               // the slot's day, not this phone's: time zones differ
  const waiting = eligibleCustom(input, cap, opts.exclude);
  const plan = weekPlan(input.spaceId, isoWeekKey(day), waiting.length >= 6);
  const wd = weekday(day);

  if (opts.mix?.custom && plan.customDays.includes(wd) && waiting.length > 0) {
    const c = waiting[0]!;
    return { cap, recycled: false, cards: [{ prompt: customAsPrompt(c), source: 'custom', askedBy: c.by, askedFor: c.for }] };
  }
  if (opts.mix?.echoFrom && plan.echoDay === wd) {
    const echo = pickEchoFrom(opts.mix.echoFrom, day, `${opts.seed}/echo`, {
      now: input.now, seen: input.seen, retired: input.retired, topicsOn: input.topicsOn, mutes: input.myMutes,
      getPrompt: (id) => pool.prompts.find((p) => p.id === id),
    });
    const prompt = echo ? echo.prompt ?? pool.prompts.find((p) => p.id === echo.promptId) : undefined;
    if (echo && prompt && !opts.exclude?.includes(prompt.id)) {
      return { cap, recycled: false, cards: [{ prompt, source: 'echo', echoOf: { day: echo.day } }] };
    }
  }
  const picked = dailyPackPick(pool, opts, input, cap, day, opts.seed);
  return picked
    ? { cap, recycled: picked.recycled, cards: [packCard(picked.prompt, undefined, opts.vars)] }
    : { cap, recycled: false, cards: [] };
}

// ── sessions (section 4.7) ───────────────────────────────────────────────────

const ARCS: Record<number, Record<number, number[]>> = {
  5: { 1: [1, 1], 2: [1, 2] },
  10: { 1: [1, 1, 1, 1], 2: [1, 1, 2, 2], 3: [1, 2, 2, 3] },
  15: { 1: [1, 1, 1, 1, 1, 1], 2: [1, 1, 2, 2, 2, 2], 3: [1, 1, 2, 2, 3, 3], 4: [1, 2, 2, 3, 3, 4] },
  25: {
    1: [1, 1, 1, 1, 1, 1, 1, 1, 1], 2: [1, 1, 1, 2, 2, 2, 2, 2, 2], 3: [1, 1, 2, 2, 2, 3, 3, 3, 2],
    4: [1, 1, 2, 2, 3, 3, 4, 4, 3],
  },
};

/** Target depths before the surfacing card. The dealt session has one more card: the closer. */
export function arcFor(minutes: 5 | 10 | 15 | 25, cap: Depth): number[] {
  const row = ARCS[minutes] ?? ARCS[10]!;
  for (let c: number = cap; c >= 1; c--) if (row[c]) return row[c]!.slice();
  return row[1]!.slice();
}

/** Tags that count toward the "at most 2 per session" rule: sensitive ones a requested pack does not require. */
function limitedTags(opts: DealOptions, pool: Pool): TopicTag[] {
  const needed = packIdsOf(opts, pool.packs).map((id) => pool.packs.find((p) => p.id === id)?.needs);
  return (Object.keys(TOPICS) as TopicTag[]).filter((t) => TOPICS[t].sensitive && !needed.includes(t));
}

const CUSTOM_SESSION_SHARE = 1 / 3;

/**
 * With `mix.custom`, about one session in three brings one question the two of you wrote. It takes the place of a card
 * in the middle, never the first or the last, where the depth still rises by no more than one tier at a time; a card
 * of its own depth makes way if there is one. The oldest question that fits goes first.
 */
function withCustomCard(cards: DealtCardData[], opts: SessionOptions, input: DealInput, cap: Depth, limited: readonly TopicTag[]): DealtCardData[] {
  if (!opts.mix?.custom || !(opts.forms ?? FORMS_V1).includes('text')) return cards;
  const dice = seeded(`${opts.seed}/custom`);
  if (dice.next() >= CUSTOM_SESSION_SHARE) return cards;
  const depthAt = (i: number): number => cards[i]!.prompt.depth;
  for (const c of eligibleCustom(input, cap, opts.exclude)) {
    const spots = cards.map((_, i) => i).filter((i) => cards[i]!.role === 'deeper' && i > 0 && i < cards.length - 1
      && c.depth <= depthAt(i - 1) + 1 && depthAt(i + 1) <= c.depth + 1
      && c.topics.every((t) => !limited.includes(t) || cards.filter((o, k) => k !== i && o.prompt.topics.includes(t)).length < 2));
    const same = spots.filter((i) => depthAt(i) === c.depth);
    if (spots.length === 0) continue;
    const spot = dice.pick(same.length > 0 ? same : spots);
    const mine: DealtCardData = { prompt: customAsPrompt(c), source: 'custom', role: 'deeper', askedBy: c.by, askedFor: c.for };
    return cards.map((card, i) => (i === spot ? mine : card));
  }
  return cards;
}

export function pickSession(pool: Pool, opts: SessionOptions, input: DealInput): Dealt {
  const cap = dealCap(opts, input);
  const eligible = eligiblePrompts(pool, opts, input, cap);
  const arc = arcFor(opts.minutes, cap);
  // Decks that begin at Wade have no Splash cards: they warm up on Wade instead of dealing nothing.
  const floor = cap >= 2 && !eligible.some((p) => p.depth === 1) && eligible.some((p) => p.depth === 2) ? 2 : 1;
  const limited = limitedTags(opts, pool);
  const used = new Set<string>();
  const tagCount = new Map<TopicTag, number>();
  const picked: Prompt[] = [];
  let recycled = false;

  const fits = (p: Prompt, more: readonly TopicTag[] = []) =>
    p.topics.every((t) => !limited.includes(t) || (tagCount.get(t) ?? 0) + (more.includes(t) ? 1 : 0) < 2);
  const open = () => eligible.filter((p) => !used.has(p.id) && fits(p));
  const isCloser = (p: Prompt) => p.closer === true && p.depth <= 2;
  /** The cards the arc may use: none that would leave the session without a closer to end on. */
  const beforeTheEnd = (): Prompt[] => {
    const all = open();
    const closers = all.filter(isCloser);
    return closers.length === 0 ? all : all.filter((p) => closers.some((c) => c.id !== p.id && fits(c, p.topics)));
  };
  const take = (p: Prompt, wasRecycled: boolean) => {
    used.add(p.id);
    picked.push(p);
    recycled = recycled || wasRecycled;
    for (const t of p.topics) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
  };
  const runForm = (): AnswerForm | undefined => {
    const n = picked.length;
    return n >= 2 && picked[n - 1]!.form === picked[n - 2]!.form ? picked[n - 1]!.form : undefined;
  };

  arc.forEach((want, i) => {
    const prev = picked.length > 0 ? picked[picked.length - 1]!.depth : 0;
    const target = Math.max(floor, Math.min(want, prev + 1));          // never rise by more than one tier
    const hit = pickOne(beforeTheEnd(), {
      seed: `${opts.seed}/${i}`, now: input.now, seen: input.seen, cap: target, target, downOnly: true,
      avoidForm: runForm() ?? opts.avoidForm,
    });
    if (hit) take(hit.prompt, hit.recycled);
  });

  const last = arc.length;
  const closers = open().filter(isCloser);
  const surfacing = closers.length > 0 ? closers : open().filter((p) => p.depth === 1);
  const end = pickOne(surfacing, {
    seed: `${opts.seed}/${last}`, now: input.now, seen: input.seen, cap: 2, avoidForm: runForm() ?? opts.avoidForm,
  });
  if (end) take(end.prompt, end.recycled);

  if (picked.length < 2) return { cap, recycled: false, cards: [] };
  let lead = true;                                                  // the leading run at the arc's first depth
  const cards = picked.map((p, i): DealtCardData => {
    const isLast = i === picked.length - 1 && end !== null;
    if (p.depth !== floor || (floor > 1 && arc[i] !== 1)) lead = false;
    const role: CardRole = isLast ? 'surfacing' : lead ? 'warm-up' : 'deeper';
    return packCard(p, role, opts.vars);
  });
  return { cap, recycled, cards: withCustomCard(cards, opts, input, cap, limited) };
}

// ── one entry point for a fresh deal ─────────────────────────────────────────

/** Deal a base for a slot: a session, a daily card or a single card, depending on the options. */
export function dealBase(pool: Pool, opts: DealOptions | SessionOptions, input: DealInput, day: LocalDay = input.today): Dealt {
  if (isSession(opts)) return pickSession(pool, opts, input);
  if (opts.kind === 'daily' && !(opts.packs && opts.packs.length > 0)) return dealDaily(pool, opts, input, day);
  const cap = dealCap(opts, input);
  const hit = pickOne(eligiblePrompts(pool, opts, input, cap), {
    seed: opts.seed, now: input.now, seen: input.seen, cap, avoidForm: opts.avoidForm,
  });
  return hit ? { cap, recycled: hit.recycled, cards: [packCard(hit.prompt, undefined, opts.vars)] } : { cap, recycled: false, cards: [] };
}

// ── swaps (section 4.8) ──────────────────────────────────────────────────────

export interface SwapRequest {
  replaced: DealtCardData;
  index: number;
  generation: number;                   // chain length + 1
  dealSeed: string;
  cap: Depth;                           // the deal's cap
  everInSlot: readonly string[];        // prompt ids that are or were in this slot
  day: LocalDay;                        // the slot's day
  maxDepth?: number;                    // surfaceFrom passes 2
  preferCloser?: boolean;               // surfaceFrom: a closer if one is left
}

/**
 * A replacement for one card: eligible under the deal's options, never deeper than the card it replaces, never a
 * prompt this slot has already held, still a closer for the surfacing position, preferably a different form.
 * Custom and echo cards are replaced from the pack lane. When the deal's own packs have nothing this phone may
 * see (a muted `needs` deck), the general deck stands in.
 */
export function pickSwap(pool: Pool, opts: DealOptions | SessionOptions, input: DealInput, req: SwapRequest): { card: DealtCardData; recycled: boolean } | null {
  const replaced = req.replaced;
  let ceiling = Math.min(req.cap, replaced.prompt.depth, req.maxDepth ?? 4);
  const daily = !isSession(opts) && opts.kind === 'daily';
  if (daily && ceiling >= 3 && !isSwimDay(input, req.day)) ceiling = 2;
  if (ceiling < 1) ceiling = 1;
  const seed = `${req.dealSeed}/s${req.index}/${req.generation}`;
  const notHere = (p: Prompt) => !req.everInSlot.includes(p.id) && p.id !== replaced.prompt.id;
  const surfacing = replaced.role === 'surfacing';

  const attempt = (o: DealOptions): { prompt: Prompt; recycled: boolean } | null => {
    const candidates = eligiblePrompts(pool, o, input, ceiling as Depth).filter(notHere);
    const spec: PickSpec = {
      seed, now: input.now, seen: input.seen, cap: ceiling, target: ceiling, downOnly: true,
      avoidForm: replaced.prompt.form,
    };
    if (surfacing) {
      const closers = candidates.filter((p) => p.closer === true && p.depth <= 2);
      if (closers.length > 0) return pickOne(closers, { ...spec, cap: Math.min(ceiling, 2), target: Math.min(ceiling, 2) });
      return pickOne(candidates.filter((p) => p.depth === 1), { ...spec, cap: 1, target: 1 });
    }
    if (req.preferCloser) spec.prefer = (p) => p.closer === true;
    return pickOne(candidates, spec);
  };

  let hit = attempt(opts);
  if (!hit && pool.packs.some((p) => p.id === FALLBACK_DECK) && !packIdsOf(opts, pool.packs).includes(FALLBACK_DECK)) {
    const usesNeeds = packIdsOf(opts, pool.packs).some((id) => pool.packs.find((p) => p.id === id)?.needs);
    if (usesNeeds) hit = attempt({ ...opts, kind: undefined, packs: [FALLBACK_DECK] });
  }
  if (!hit) return null;
  return { card: packCard(hit.prompt, replaced.role, opts.vars), recycled: hit.recycled };
}

/**
 * The day on which the first-week shallows end: the day the later partner joined, plus 7. The join day is read in UTC on
 * every phone, so that partners in different time zones agree on the last shallow day.
 */
export function firstWeekEnd(joinedAt: readonly number[]): LocalDay | undefined {
  if (joinedAt.length === 0) return undefined;
  return addDays(dayFromNumber(Math.floor(Math.max(...joinedAt) / DAY_MS)), 7);
}
