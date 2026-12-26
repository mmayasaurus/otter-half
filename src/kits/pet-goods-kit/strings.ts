// All copy of the kit (spec 6.8). Dry, warm, never a nudge.
// STRINGS is what the copy lint reads; the code uses S, which fills the words in.
import { dateLabel, fill, timeLabel } from '@/core/copy';
import type { CopyAllow } from '@/core/copy';
import type { BuyFail, Rarity, ThanksKind } from './types';

export const STRINGS = {
  'item.new': 'New: {item}',
  'item.yours': 'Yours',
  'item.wished': 'On the wish list',
  'item.short.aria': 'need {n} more',
  'rarity.common': 'Common', 'rarity.uncommon': 'Uncommon', 'rarity.rare': 'Rare', 'rarity.treasure': 'Treasure',
  'price.shells': '{n} {n|Shell|Shells}', 'price.pearls': '{n} {n|Pearl|Pearls}',

  'wish.add': 'Wish for {item}',
  'wish.remove': 'Take {item} off your wishes',
  'wish.full': 'Three wishes on the shelf. Swap one out?',
  'wish.error': "That didn't stick. Try again in a moment.",

  'buy.for': 'For', 'buy.for.me': 'Me', 'buy.for.raft': 'The Raft', 'buy.for.gift': 'A gift for {name}', 'buy.for.short': 'For {name}',
  'btn.buy': 'Bring it home', 'btn.wrap': 'Wrap it up', 'btn.another': 'Get another', 'btn.owned': 'Already yours',
  'buy.giftOne': 'Gift one to {name}', 'btn.ask': 'Ask {name}', 'btn.sayYes': 'Yes, bring it home', 'btn.close': 'Close',
  'buy.haveOne': 'You have one.', 'buy.partnerHas': '{name} already has this one.',
  'buy.leaves': 'Leaves the purse at {left}',
  'buy.short.shells': "{n} more {n|Shell|Shells} and it's yours.", 'buy.short.pearls': "{n} more {n|Pearl|Pearls} and it's yours.",
  'buy.asked': 'Asked. It will wait on the shelf.', 'buy.theyAsked': '{name} spotted this too.',
  'buy.askFull': 'Three things are waiting for a yes already.',
  'buy.offline.shells': 'The market needs a signal. Your Shells are safe.', 'buy.offline.pearls': 'The market needs a signal. Your Pearls are safe.',
  'buy.error': "That didn't go through. Nothing was spent.",
  'buy.notSold': "This one isn't sold. It has to be found.",
  'buy.duo': 'For both of you', 'buy.set': 'From {set}',
  'buy.done': '{Item} {n|is|are} home.', 'buy.slow': 'Still on its way. Give it a moment.',
  'buy.gate.title': 'This one is made for two otters.', 'buy.gate.body': 'It opens up as soon as your partner has joined.',

  'fail.funds': 'Not enough in the purse for this one yet.', 'fail.owned': 'You have this one already.',
  'fail.offline': 'The market needs a signal.', 'fail.notForSale': "This one isn't sold.", 'fail.unpaired': 'This one is made for two otters.',

  'notice.ask.title': '{name} picked out {item}', 'notice.ask.body': '{n} {n|Pearl|Pearls}. Shall we?', 'notice.yes.title': '{Item} {n|is|are} ours',
  'ask.incoming': '{name} spotted this. Shall we?', 'ask.outgoing': 'A yes from {name} brings it home.', 'ask.later': 'Saving this one for later',
  'btn.yes': "Yes, let's", 'btn.notNow': 'Not this tide', 'btn.withdraw': 'Never mind',
  'ask.funds': 'Not enough Pearls yet. It will keep.', 'ask.gone': 'That one is already settled.',

  'feed.pearl': 'brought home {item}',

  'gift.title': 'A parcel for {name}', 'gift.title.alone': 'A parcel',
  'gift.items': 'What goes in', 'gift.items.hint': 'Up to three things', 'gift.items.full': 'Three things is a full parcel.',
  'gift.wrap': 'Wrapping', 'gift.note': 'A note', 'gift.note.hint': 'Say something small',
  'empty.gift.title': 'Nothing to wrap yet.', 'empty.gift.body': 'The market has ideas.', 'btn.market': 'To the market',
  'gift.gate.title': 'A parcel needs somebody to go to.', 'gift.gate.body': 'Wrapping opens up as soon as your partner has joined.',
  'gift.when': 'When', 'gift.when.now': 'Now', 'gift.when.timed': 'Pick a time', 'gift.when.rainy': 'A rainy day', 'gift.when.field': 'Arrives',
  'gift.timed.hint': "It turns up in {name}'s pocket by itself.",
  'gift.rainy.hint': "It waits quietly and turns up when {name} logs a rough day. You won't be told when. That's the point.",
  'gift.left': '{n} {n|parcel|parcels} left today', 'gift.left.none': 'Three parcels today already. More room on the next tide.',
  'btn.send': 'Send it off', 'btn.done': 'Done', 'btn.keep': 'Keep it for myself',
  'gift.worn': "You're wearing this. It comes off when you wrap it.",
  'gift.stash': 'Bought to give', 'gift.stash.line': '{thing}: bought to give.',
  'gift.sent.now': "Tucked into {name}'s pocket.", 'gift.sent.rainy': 'Tucked away for a rainy day.',
  'gift.sent.soon': 'It will arrive {day} at {time}.', 'gift.sent.date': 'It will arrive on {day} at {time}.',
  'gift.sent.offline': "It will set off when you're back in signal.",
  'gift.error': "That didn't set off. Everything is still yours.",
  'gift.error.unknown': "One of these isn't something we know how to wrap.", 'gift.error.staying': 'One of these is staying put, so it cannot be wrapped.',
  'gift.error.count': 'Pick one, two or three things.', 'gift.error.note': 'The note is a little long for the parcel. 140 letters fit.',
  'gift.error.time': 'Pick a time a few minutes from now, up to a year ahead.', 'gift.error.moved': 'One of these has moved on already.',
  'gift.error.pocket': 'That parcel is not in your pocket.', 'gift.error.other': 'That one could not be wrapped.',
  'notice.gift.title': "Something's in your pocket",

  'pocket.label': 'Your pocket', 'pocket.empty': "Pocket's empty. Room for something.", 'pocket.arrived': 'Something new in your pocket.',
  'pocket.parcel.aria': 'A parcel from {name}',

  'open.from': 'From {name}', 'btn.untie': 'Untie it', 'open.how': 'Tap to untie, or hold to take your time.',
  'open.rainy.title': 'Tucked away for a day like this.', 'open.rainy.body': 'Open it now, or keep it for later.', 'btn.later': 'Keep it for later',
  'open.kept': 'Kept for a rainy day. The weather has been kind, so here it is.',
  'open.gone': 'This parcel has nothing left in it.', 'open.note': '{name} wrote', 'btn.wear': 'Wear it', 'btn.place': 'Find it a spot',
  'thanks.ask': 'Send {name} something back, if you like', 'thanks.sent': '{kind} sent.', 'thanks.error': "That didn't go out. Try once more.",
  'thanks.paw': 'Paw squeeze', 'thanks.nose': 'Nose boop', 'thanks.spin': 'Happy spin', 'thanks.shell': 'Shell clink',
  'notice.thanks.paw.title': '{name} sent a paw squeeze', 'notice.thanks.nose.title': '{name} sent a nose boop',
  'notice.thanks.spin.title': '{name} sent a happy spin', 'notice.thanks.shell.title': '{name} sent a shell clink',
  'notice.thanks.body': 'For the parcel.',

  'partner.unnamed': 'your otter',
} as const;

export const COPY_ALLOW: CopyAllow = {
  'notice.thanks.shell.title': { rules: ['glossary'], why: 'Two shells clinked together, a way to say thank you. Not the currency.' },
};

/** "the Tandem Float", also for names that bring their own article, and "Heron's Loan", which needs none. */
export function theItem(name: string): string {
  const own = /^(The|A) (.*)$/.exec(name);
  if (own) return `${(own[1] as string).toLowerCase()} ${own[2]}`;
  return /^[\w-]+'s /.test(name) ? name : `the ${name}`;
}
/** Mossy Stones are, a Jar of Buttons is. 2 or 1, for `{n|is|are}`. */
export const itemCount = (name: string): 1 | 2 => (/[^s]s$/.test(name) && !name.includes(' of ') ? 2 : 1);

const say = (key: keyof typeof STRINGS, vars?: Record<string, string | number>): string => fill(STRINGS[key], vars);
const s = STRINGS;
const thanks: Record<ThanksKind, 'paw' | 'nose' | 'spin' | 'shell'> = {
  'paw-squeeze': 'paw', 'nose-boop': 'nose', 'happy-spin': 'spin', 'shell-clink': 'shell',
};

export const S = {
  newThing: (item: string) => say('item.new', { item }),
  yours: s['item.yours'], wished: s['item.wished'],
  rarity: { common: s['rarity.common'], uncommon: s['rarity.uncommon'], rare: s['rarity.rare'], treasure: s['rarity.treasure'] } satisfies Record<Rarity, string>,
  price: { shells: (n: number) => say('price.shells', { n }), pearls: (n: number) => say('price.pearls', { n }) },
  needMore: (n: number) => say('item.short.aria', { n }),

  wishAdd: (item: string) => say('wish.add', { item: theItem(item) }),
  wishRemove: (item: string) => say('wish.remove', { item: theItem(item) }),
  wishFull: s['wish.full'], wishFailed: s['wish.error'],

  buy: {
    forLabel: s['buy.for'], forMe: s['buy.for.me'], forRaft: s['buy.for.raft'],
    forGift: (name: string) => say('buy.for.gift', { name }), forGiftShort: (name: string) => say('buy.for.short', { name }),
    primary: s['btn.buy'], gift: s['btn.wrap'], another: s['btn.another'], already: s['btn.owned'],
    haveOne: s['buy.haveOne'], partnerHas: (name: string) => say('buy.partnerHas', { name }), giftOne: (name: string) => say('buy.giftOne', { name }),
    leaves: (left: string) => say('buy.leaves', { left }),
    short: (n: number, kind: 'shells' | 'pearls') => say(`buy.short.${kind}`, { n }),
    ask: (name: string) => say('btn.ask', { name }), asked: s['buy.asked'], theyAsked: (name: string) => say('buy.theyAsked', { name }),
    sayYes: s['btn.sayYes'], askFull: s['buy.askFull'],
    offline: s['buy.offline.shells'], offlinePearls: s['buy.offline.pearls'], error: s['buy.error'], notSold: s['buy.notSold'],
    duo: s['buy.duo'], set: (set: string) => say('buy.set', { set }),
    done: (item: string) => say('buy.done', { item: theItem(item), n: itemCount(item) }), close: s['btn.close'], slow: s['buy.slow'],
    bothOfYou: s['buy.gate.title'], gateBody: s['buy.gate.body'],
  },
  fail: {
    funds: s['fail.funds'], owned: s['fail.owned'], 'needs-partner-ok': s['buy.asked'], offline: s['fail.offline'],
    'not-for-sale': s['fail.notForSale'], unpaired: s['fail.unpaired'],
  } satisfies Record<BuyFail, string>,

  ask: {
    notifyTitle: (name: string, item: string) => say('notice.ask.title', { name, item: theItem(item) }),
    notifyBody: (n: number) => say('notice.ask.body', { n }),
    yesTitle: (item: string) => say('notice.yes.title', { item: theItem(item), n: itemCount(item) }),
    incoming: (name: string) => say('ask.incoming', { name }), outgoing: (name: string) => say('ask.outgoing', { name }), later: s['ask.later'],
    yes: s['btn.yes'], notNow: s['btn.notNow'], withdraw: s['btn.withdraw'], funds: s['ask.funds'], gone: s['ask.gone'],
  },

  feedPearl: (item: string) => say('feed.pearl', { item: theItem(item) }),

  gift: {
    title: (name: string | null) => (name === null ? s['gift.title.alone'] : say('gift.title', { name })),
    items: s['gift.items'], itemsHint: s['gift.items.hint'], three: s['gift.items.full'], wrap: s['gift.wrap'], note: s['gift.note'], notePlaceholder: s['gift.note.hint'],
    empty: s['empty.gift.title'], emptyBody: s['empty.gift.body'], toMarket: s['btn.market'],
    alone: s['gift.gate.title'], aloneBody: s['gift.gate.body'],
    when: s['gift.when'], now: s['gift.when.now'], timed: s['gift.when.timed'], rainy: s['gift.when.rainy'], whenField: s['gift.when.field'],
    timedHint: (name: string) => say('gift.timed.hint', { name }), rainyHint: (name: string) => say('gift.rainy.hint', { name }),
    left: (n: number) => (n === 0 ? s['gift.left.none'] : say('gift.left', { n })),
    send: s['btn.send'], worn: s['gift.worn'], boughtToGive: s['gift.stash'], boughtLine: (thing: string) => say('gift.stash.line', { thing }), keepIt: s['btn.keep'],
    sentNow: (name: string) => say('gift.sent.now', { name }), sentRainy: s['gift.sent.rainy'],
    /** "tomorrow at 9 am", "on Friday at 18:30" */
    sentTimed: (at: number, now: number) => {
      const day = dateLabel(new Date(at), 'soft', new Date(now));
      return say(day === 'today' || day === 'tomorrow' ? 'gift.sent.soon' : 'gift.sent.date', { day, time: timeLabel(new Date(at)) });
    },
    offline: s['gift.sent.offline'], done: s['btn.done'], failed: s['gift.error'],
    error: {
      'unknown-item': s['gift.error.unknown'], unpaired: s['gift.gate.title'], 'not-giftable': s['gift.error.staying'], 'too-many': s['gift.error.count'],
      'note-too-long': s['gift.error.note'], 'bad-time': s['gift.error.time'], 'daily-limit': s['gift.left.none'], 'not-yours': s['gift.error.moved'],
      'not-in-pocket': s['gift.error.pocket'], 'key-required': s['gift.error.other'],
    },
  },
  notifyGift: s['notice.gift.title'],

  pocket: {
    label: s['pocket.label'], empty: s['pocket.empty'], arrived: s['pocket.arrived'], parcel: (name: string) => say('pocket.parcel.aria', { name }),
  },
  reveal: {
    from: (name: string) => say('open.from', { name }), open: s['btn.untie'], hold: s['open.how'],
    rainyTitle: s['open.rainy.title'], rainyBody: s['open.rainy.body'], later: s['btn.later'], kept: s['open.kept'],
    thanks: (name: string) => say('thanks.ask', { name }), thanked: (kind: string) => say('thanks.sent', { kind }), thankFailed: s['thanks.error'],
    wear: s['btn.wear'], place: s['btn.place'], done: s['btn.done'], gone: s['open.gone'], noteFrom: (name: string) => say('open.note', { name }),
  },
  thanks: {
    'paw-squeeze': s['thanks.paw'], 'nose-boop': s['thanks.nose'], 'happy-spin': s['thanks.spin'], 'shell-clink': s['thanks.shell'],
  } satisfies Record<ThanksKind, string>,
  thanksNotify: (name: string, kind: ThanksKind) => say(`notice.thanks.${thanks[kind]}.title`, { name }),
  thanksNotifyBody: s['notice.thanks.body'],
  partner: s['partner.unnamed'],
} as const;
