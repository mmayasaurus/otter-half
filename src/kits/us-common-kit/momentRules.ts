// Moments — the table and the pure planner (spec 4.10). moment() in moments.ts executes what planMoment returns.
import { markId, refKey } from './ids';
import { shorten } from './text';
import type { LocalDay, MomentDef, MomentOpts, UsMomentKind, UsNumber } from './types';

const SILENT = { feature: 'us-common-kit', reason: '', silent: true } as const;

/** Starting values for the economy owner to tune. `reason` is what people read in the reward toast and the wallet.
 *  Kinds that never pay leave it empty. "each" kinds are keyed and called by each partner's phone. */
export const US_MOMENTS: Readonly<Record<string, MomentDef>> = Object.freeze({
  'question.answered': { feature: 'us-tide-question', reason: 'Answered a Tide Question', actor: { shells: 3, xp: 2 }, perDay: 1 },
  'question.pair': {
    feature: 'us-tide-question', reason: 'Both answered the Tide Question', raft: { pearls: 1, xp: 5 }, feed: "answered today's Tide Question together",
    icon: '🌊', number: 'questionsTogether',
  },
  // Stats only, for every completed pair. It shares question.pair's mark, so a day that fires both counts once.
  'question.together': { feature: 'us-tide-question', reason: '', number: 'questionsTogether', needsKey: true, markAs: 'question.pair' },
  'question.written': { feature: 'us-tide-question', reason: 'Wrote a question', actor: { shells: 1, xp: 1 }, perDay: 3 },

  'ripple.sent': { feature: 'us-ripples', reason: 'Sent a ripple', actor: { shells: 1, xp: 1 }, perDay: 3, number: 'ripplesSent' },
  'ripple.answered': { feature: 'us-ripples', reason: 'Answered a ripple', actor: { shells: 1, xp: 1 }, perDay: 3 },
  'win.shared': {
    feature: 'us-ripples', reason: 'Shared a win', actor: { shells: 2, xp: 2 }, perDay: 2, feed: 'shared a win', feedOncePerDay: true,
    icon: '🏅', number: 'winsShared',
  },
  'win.cheered': {
    feature: 'us-ripples', reason: 'Cheered a win', actor: { shells: 1, xp: 2 }, perDay: 2, feed: 'cheered a win', feedOncePerDay: true, icon: '🏅',
  },
  'squeeze.together': { feature: 'us-ripples', reason: 'Held paws', raft: { pearls: 1, xp: 3 }, number: 'squeezes' },
  'squeeze.milestone': {
    feature: 'us-ripples', reason: 'A paw-holding milestone', raft: { pearls: 0, xp: 5 }, feed: 'held paws for the {title} time', feedBare: 'held paws again', icon: '🐾',
  },

  'bottle.sent': { feature: 'us-bottles', reason: 'Sent a bottle', actor: { shells: 1, xp: 1 }, perDay: 3, number: 'bottlesSent' },
  'bottle.opened': { feature: 'us-bottles', reason: 'Opened a bottle', actor: { shells: 1, xp: 1 }, perDay: 3, number: 'bottlesOpened' },
  'capsule.sealed': { feature: 'us-bottles', reason: 'Sealed a time capsule', raft: { pearls: 2, xp: 10 }, feed: "sealed this year's time capsule", icon: '🏺' },
  'capsule.opened': { feature: 'us-bottles', reason: 'Opened a time capsule', raft: { pearls: 3, xp: 15 }, feed: 'opened a time capsule', icon: '🏺' },

  'jar.note': { feature: 'us-jar', reason: 'Dropped a thank-you in the jar', actor: { shells: 1, xp: 1 }, perDay: 3, number: 'thanksGiven' },
  'thanks.stamp': { feature: 'us-jar', reason: 'Said I saw that', actor: { shells: 0, xp: 1 }, perDay: 5, number: 'thanksGiven' },
  'jar.opened-together': {
    feature: 'us-jar', reason: 'Tipped out the jar together', raft: { pearls: 1, xp: 5 }, feed: 'tipped out the jar', icon: '🫙', number: 'jarsTipped',
  },
  'jar.pane': { feature: 'us-jar', reason: 'Finished a mosaic pane', raft: { pearls: 0, xp: 10 }, feed: 'finished a mosaic pane: {title}', feedBare: 'finished a mosaic pane', icon: '🫙' },
  'jar.opened-solo': { feature: 'us-jar', reason: 'Read the jar', actor: { shells: 2, xp: 2 }, perDay: 1 },

  'date.matched': { feature: 'us-dates', reason: 'Matched on a date idea', actor: { shells: 1, xp: 1 }, needsKey: true },
  'date.done': {
    feature: 'us-dates', reason: 'Went on a date', actor: { shells: 5, xp: 0 }, raft: { pearls: 2, xp: 15 }, needsKey: true,
    feed: 'went on a date: {title}', feedBare: 'went on a date', icon: '🕯️', number: 'datesDone',
  },
  'first.logged': {
    feature: 'us-dates', reason: 'Tried something new', actor: { shells: 3, xp: 0 }, raft: { pearls: 0, xp: 5 }, needsKey: true,
    feed: 'tried something new', icon: '🌱', number: 'firsts',
  },
  'pick.decided': { feature: 'us-picks', reason: 'Settled a pick', actor: { shells: 1, xp: 1 }, needsKey: true, number: 'picksDecided' },

  'list.item-ticked': { feature: 'us-lists', reason: '', number: 'itemsTicked' },
  'list.run-landed': {
    feature: 'us-lists', reason: 'Finished a shopping run', actor: { shells: 3, xp: 2 }, perDay: 2, feed: 'finished a shopping run', feedOncePerDay: true,
    icon: '🧺', number: 'runsLanded',
  },
  'list.ticked': { feature: 'us-lists', reason: '', number: 'itemsTicked' },
  'list.todo-done': { feature: 'us-lists', reason: 'Ticked off a to-do', actor: { shells: 1, xp: 0 }, perDay: 5, number: 'todosDone' },
  'list.packed': {
    feature: 'us-lists', reason: 'Packed for a trip', actor: { shells: 3, xp: 0 }, raft: { pearls: 1, xp: 3 }, needsKey: true, feed: 'packed for {title}',
    feedBare: 'packed for a trip', icon: '🎒', number: 'tripsPacked',
  },
  'list.twin-add': { feature: 'us-lists', reason: '', number: 'greatMinds' },

  'routine.done.light': {
    feature: 'us-chores', reason: 'Kept things shipshape', actor: { shells: 1, xp: 1 }, perDay: 6, feed: 'kept things shipshape', feedOncePerDay: true,
    feedGroup: 'routine.done', icon: '🧽', number: 'routinesDone',
  },
  'routine.done.medium': {
    feature: 'us-chores', reason: 'Kept things shipshape', actor: { shells: 2, xp: 1 }, perDay: 6, feed: 'kept things shipshape', feedOncePerDay: true,
    feedGroup: 'routine.done', icon: '🧽', number: 'routinesDone',
  },
  'routine.done.heavy': {
    feature: 'us-chores', reason: 'Kept things shipshape', actor: { shells: 3, xp: 1 }, perDay: 6, feed: 'kept things shipshape', feedOncePerDay: true,
    feedGroup: 'routine.done', icon: '🧽', number: 'routinesDone',
  },

  'event.added': { feature: 'us-calendar', reason: 'Planned something', actor: { shells: 1, xp: 0 }, perDay: 3, number: 'eventsPlanned' },
  'event.surprise-revealed': { feature: 'us-calendar', reason: 'Revealed a surprise', raft: { pearls: 1, xp: 5 }, feed: 'revealed a surprise', icon: '🎁' },
  'calendar.planned': { feature: 'us-calendar', reason: '', number: 'eventsPlanned', needsKey: true },
  'calendar.date-kept': { feature: 'us-calendar', reason: '', number: 'dateNightsKept', needsKey: true },
  'calendar.surprise-revealed': { feature: 'us-calendar', reason: '', needsKey: true, feed: 'revealed a surprise', icon: '🎁' },

  'memory.added': {
    feature: 'us-memories', reason: 'Added a memory', actor: { shells: 2, xp: 2 }, perDay: 3, feed: 'added a memory', feedOncePerDay: true,
    icon: '📷', number: 'memoriesKept',
  },
  'memory.both-sides': { feature: 'us-memories', reason: 'Told both sides of a memory', raft: { pearls: 1, xp: 3 } },
  'laugh.banked': { feature: 'us-memories', reason: 'Banked a laugh', actor: { shells: 1, xp: 1 }, perDay: 3, number: 'memoriesKept' },

  'board.pinned': { feature: 'us-board', reason: 'Pinned to the Drift Board', actor: { shells: 1, xp: 0 }, perDay: 3 },
  'doodle.pinned': { feature: 'us-board', reason: 'Pinned a doodle', actor: { shells: 1, xp: 1 }, perDay: 3, number: 'doodles' },
  'board.drew-together': { feature: 'us-board', reason: 'Drew together', raft: { pearls: 1, xp: 3 }, feed: 'drew together on the Drift Board', icon: '🖍️' },

  'deck.session': { feature: 'us-decks', reason: 'Played Lantern Decks', actor: { shells: 3, xp: 3 }, perDay: 1 },
  'deck.session-together': {
    feature: 'us-decks', reason: 'A Lantern Decks evening together', raft: { pearls: 1, xp: 5 }, feed: 'spent a Lantern Decks evening', icon: '🏮', number: 'deckNights',
  },

  'wish.added': { feature: 'us-wishes', reason: 'Made a wish', actor: { shells: 1, xp: 0 }, perDay: 3 },
  'dream.done': {
    feature: 'us-wishes', reason: 'Made a Someday happen', actor: { shells: 3, xp: 0 }, raft: { pearls: 1, xp: 10 }, needsKey: true,
    feed: 'made a Someday happen: {title}', feedBare: 'made a Someday happen', icon: '✨', number: 'dreamsDone',
  },
  'gift.given': { feature: 'us-wishes', reason: 'Gave a gift', actor: { shells: 2, xp: 5 }, needsKey: true, number: 'giftsGiven' },

  'shelf.finished': { feature: 'us-shelf', reason: 'Finished something on the shelf', actor: { shells: 2, xp: 2 }, perDay: 2 },
  'shelf.finished-together': {
    feature: 'us-shelf', reason: 'Finished something together', raft: { pearls: 1, xp: 5 }, feed: 'finished {title} together', feedBare: 'finished something together',
    icon: '📚', number: 'shelfFinished',
  },

  'raft-check.half': { feature: 'us-raft-check', reason: 'Did my half of the Raft Check', actor: { shells: 3, xp: 2 }, perDay: 1 },
  'raft-check.together': {
    feature: 'us-raft-check', reason: 'Held a Raft Check', raft: { pearls: 2, xp: 10 }, feed: 'held a Raft Check', icon: '🧭', number: 'raftChecks',
  },
  'raft-check.topic': { feature: 'us-raft-check', reason: '', silent: true },

  'tab.treat': {
    feature: 'us-tab', reason: 'Made it a treat', actor: { shells: 1, xp: 1 }, perDay: 2, feed: 'made it a treat: {title}',
    feedBare: 'made it a treat', icon: '🎀',
  },
  'tab.slip-redeemed': { feature: 'us-tab', reason: 'Redeemed a treat slip', actor: { shells: 1, xp: 1 }, needsKey: true },
  'tab.entry': { feature: 'us-tab', reason: '', silent: true },
  'tab.evened': { feature: 'us-tab', reason: '', silent: true },

  'chat.exchange': { feature: 'us-chat', reason: 'Chatted today', actor: { shells: 0, xp: 2 }, needsKey: true },
  'chat.message': { feature: 'us-chat', reason: '', number: 'messagesSent' },
  'place.pinned': { feature: 'us-almanac', reason: 'Pinned a place', actor: { shells: 1, xp: 0 }, perDay: 3, number: 'placesPinned' },

  'milestone.reached': {
    feature: 'us-almanac', reason: 'Reached a milestone', raft: { pearls: 3, xp: 25 }, feed: 'reached {title}', feedBare: 'reached a milestone', icon: '🎉',
  },
  'milestone.small': {
    feature: 'us-almanac', reason: 'Reached a milestone', raft: { pearls: 1, xp: 10 }, feed: 'reached {title}', feedBare: 'reached a milestone', icon: '🎉',
  },

  'thread.comment': SILENT,
  'reaction.set': SILENT,
  'sky.set': SILENT,
  'wave.sent': SILENT,
} satisfies Record<string, MomentDef>);

export const FEED_TITLE_MAX = 40;

export interface RewardAsk { feature: string; reason: string; shells?: number; pearls?: number; xp?: number; key?: string }
export interface FeedAsk { feature: string; text: string; icon?: string; link?: string; together: boolean; key?: string }

export interface MomentPlan {
  /** keyed number: one tiny idempotent mark document */
  mark?: { id: string; data: { k: string; d: LocalDay } };
  /** unkeyed number: atomic increment of the Raft counter */
  inc?: { field: UsNumber; by: number };
  actorGrant?: RewardAsk;
  /** the per-day device count to store once the actor grant has been asked for */
  bumpCountTo?: number;
  raftGrant?: RewardAsk;
  feed?: FeedAsk;
  /** dev-only hint about a misuse (unknown kind, a raft part without a key …) */
  warn?: string;
}

export interface MomentCtx {
  /** memberTag(me.id) */
  tag: string;
  /** day.today() on the calling phone */
  today: LocalDay;
  /** how many times this device already asked for the actor part of this kind today */
  countToday: number;
  /** builds the feed link from opts.about */
  linkOf?(about: NonNullable<MomentOpts['about']>): string;
}

const amounts = (a: { shells?: number; pearls?: number; xp?: number }): { shells?: number; pearls?: number; xp?: number } => {
  const out: { shells?: number; pearls?: number; xp?: number } = {};
  if (a.shells) out.shells = a.shells;
  if (a.pearls) out.pearls = a.pearls;
  if (a.xp) out.xp = a.xp;
  return out;
};

function feedText(def: MomentDef, opts: MomentOpts): string {
  const template = def.feed ?? '';
  if (!template.includes('{title}')) return template;
  // A caller may hand over the whole finished line ("packed for Lisbon"): it is used once, not nested.
  const lead = template.slice(0, template.indexOf('{title}')).trim();
  const given = (opts.text ?? opts.about?.title ?? '').trim();
  if (lead && given.startsWith(`${lead} `)) return shorten(given, lead.length + 1 + FEED_TITLE_MAX);
  const title = shorten(given, FEED_TITLE_MAX);
  // A function, because in a replacement string "$$" and "$&" mean something else.
  if (title) return template.replace('{title}', () => title);
  return def.feedBare ?? template.replace(/:?\s*\{title\}/, '').replace(/\s+/g, ' ').trim();
}

/** Everything one moment() call should do, as data. Never throws. */
export function planMoment(def: MomentDef | undefined, kind: UsMomentKind, opts: MomentOpts, ctx: MomentCtx): MomentPlan {
  if (!def) return { warn: `unknown moment kind "${kind}"` };
  if (def.silent) return {};
  const plan: MomentPlan = {};
  // Once-only kinds fall back to the ref they are about, so `moment(kind, { about })` is idempotent too.
  const once = def.raft != null || def.needsKey === true;
  const given = typeof opts.key === 'string' && opts.key !== '' ? opts.key : undefined;
  const key = given ?? (once && opts.about ? refKey(opts.about) : undefined);
  const warn: string[] = [];

  // 1. Number. Once-only kinds leave a mark even without a number, so hasMoment() can answer for them.
  if (key && (def.number || once)) {
    const marked = def.markAs ?? kind;
    plan.mark = { id: markId(marked, key), data: { k: marked, d: ctx.today } };
  } else if (def.number) {
    const by = Number.isFinite(opts.n) ? Math.max(0, Math.round(opts.n as number)) : 1;
    if (by > 0) plan.inc = { field: def.number, by };
  }
  // 2. Quiet: counters still count, nothing else happens
  if (opts.quiet) return plan;

  // 3. Actor part
  if (def.actor) {
    const ask = { feature: def.feature, reason: def.reason, ...amounts(def.actor) };
    if (key) plan.actorGrant = { ...ask, key: `us:${kind}:${key}:${ctx.tag}` };
    else if (def.perDay != null) {
      if (ctx.countToday < def.perDay) {
        plan.actorGrant = { ...ask, key: `us:${kind}:${ctx.tag}:${ctx.today}:${ctx.countToday + 1}` };
        plan.bumpCountTo = ctx.countToday + 1;
      }
    } else if (def.needsKey) warn.push(`"${kind}" pays each partner once per key — pass opts.key or opts.about`);
    else plan.actorGrant = ask;
  }
  // 4. Raft part
  if (def.raft) {
    if (key) plan.raftGrant = { feature: def.feature, reason: def.reason, ...amounts(def.raft), key: `us:${kind}:${key}` };
    else warn.push(`"${kind}" has a Raft reward and needs opts.key or opts.about`);
  }
  // 5. Feed
  if (def.feed && !opts.noFeed && (key || !once)) {
    const feed: FeedAsk = { feature: def.feature, text: feedText(def, opts), together: Boolean(def.raft) };
    const icon = def.icon ?? opts.about?.emoji;
    if (icon) feed.icon = icon;
    if (opts.about && ctx.linkOf) feed.link = ctx.linkOf(opts.about);
    if (key) feed.key = `us:${kind}:${key}`;
    else if (def.feedOncePerDay) feed.key = `us:${def.feedGroup ?? kind}:${ctx.tag}:${ctx.today}`;
    plan.feed = feed;
  }
  if (warn.length) plan.warn = warn.join('; ');
  return plan;
}

/** Device-local per-day counts for `perDay` (rolls over at a new local day). */
export interface DayCounts { d: LocalDay; c: Record<string, number> }

export function countFor(store: DayCounts | null | undefined, kind: string, today: LocalDay): number {
  return store && store.d === today ? store.c[kind] ?? 0 : 0;
}

export function withCount(store: DayCounts | null | undefined, kind: string, today: LocalDay, count: number): DayCounts {
  const base = store && store.d === today ? store.c : {};
  return { d: today, c: { ...base, [kind]: count } };
}

/** Raft numbers = the incremented fields plus the marks whose kind maps to each number. */
export function tallyNumbers(
  incremented: Partial<Record<string, unknown>> | undefined | null,
  marks: Array<{ k?: unknown } | null | undefined>,
): Record<UsNumber, number> {
  const out = Object.fromEntries(US_NUMBERS.map((n) => [n, 0])) as Record<UsNumber, number>;
  for (const n of US_NUMBERS) {
    const v = incremented?.[n];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[n] = v;
  }
  for (const m of marks) {
    const number = typeof m?.k === 'string' ? US_MOMENTS[m.k]?.number : undefined;
    if (number) out[number] += 1;
  }
  return out;
}

export const US_NUMBERS: UsNumber[] = [
  'questionsTogether', 'ripplesSent', 'winsShared', 'squeezes', 'bottlesSent', 'bottlesOpened', 'thanksGiven',
  'jarsTipped', 'datesDone', 'firsts', 'picksDecided', 'runsLanded', 'itemsTicked', 'routinesDone', 'eventsPlanned',
  'memoriesKept', 'doodles', 'deckNights', 'dreamsDone', 'giftsGiven', 'shelfFinished', 'raftChecks', 'messagesSent',
  'placesPinned', 'dateNightsKept', 'todosDone', 'tripsPacked', 'greatMinds',
];
