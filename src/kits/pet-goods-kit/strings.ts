// All copy of the kit (spec 6.8). Dry, warm, never a nudge: nothing here reports on what somebody has not done.
import type { BuyFail, BuyFor, Rarity, ThanksKind } from './types';

/** "the Tandem Float", also for names that bring their own article. */
export function theItem(name: string): string {
  const m = /^(The|A) (.*)$/.exec(name);
  return m ? `${(m[1] as string).toLowerCase()} ${m[2]}` : `the ${name}`;
}
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const S = {
  newThing: (item: string) => `New: ${item}`,
  yours: 'Yours', fromYou: 'From you',
  rarity: { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', treasure: 'Treasure' } satisfies Record<Rarity, string>,
  price: { shells: (n: number) => plural(n, 'Shell'), pearls: (n: number) => plural(n, 'Pearl') },
  needMore: (n: number) => `need ${n} more`,

  wishAdd: (item: string) => `Wish for ${theItem(item)}`,
  wishRemove: (item: string) => `Take ${theItem(item)} off your wishes`,
  wished: 'On the wish list', wishFull: 'Three wishes on the shelf. Swap one out?',
  wishFailed: "That didn't stick. Try again in a moment.",

  buy: {
    title: 'A closer look',
    forLabel: 'For',
    forMe: 'Me', forRaft: 'The Raft', forGift: (partner: string) => `A gift for ${partner}`, forGiftShort: (partner: string) => `For ${partner}`,
    primary: 'Bring it home', gift: 'Wrap it up', another: 'Get another', already: 'Already yours',
    haveOne: 'You have one.', partnerHas: (partner: string) => `${partner} already has this one.`,
    giftOne: (partner: string) => `Gift one to ${partner}`,
    leaves: (left: string) => `Leaves the purse at ${left}`,
    short: (n: number, kind: 'shells' | 'pearls') => `${plural(n, kind === 'shells' ? 'more Shell' : 'more Pearl')} and it's yours.`,
    ask: (partner: string) => `Ask ${partner}`, asked: 'Asked. It will wait on the shelf.',
    theyAsked: (partner: string) => `${partner} spotted this too.`, sayYes: 'Yes, bring it home',
    askFull: 'Three things are waiting for a yes already.',
    offline: 'The market needs a signal. Your Shells are safe.', offlinePearls: 'The market needs a signal. Your Pearls are safe.',
    error: "That didn't go through. Nothing was spent.",
    notSold: "This one isn't sold. It has to be found.",
    duo: 'For both of you', set: (name: string) => `From ${name}`,
    done: (item: string) => `${capital(theItem(item))} is home.`, close: 'Close', slow: 'Still on its way. Give it a moment.',
    bothOfYou: 'This one is made for two otters.', gateBody: 'It opens up as soon as your partner has joined.',
  },
  fail: {
    funds: 'Not enough in the purse for this one yet.', owned: 'You have this one already.',
    'needs-partner-ok': 'Asked. It will wait on the shelf.', offline: 'The market needs a signal.',
    'not-for-sale': "This one isn't sold.", unpaired: 'This one is made for two otters.',
  } satisfies Record<BuyFail, string>,
  forWhom: { me: 'for you', raft: 'for the Raft', gift: 'to give' } satisfies Record<BuyFor, string>,

  ask: {
    notifyTitle: (name: string, item: string) => `${name} spotted ${theItem(item)}`,
    notifyBody: (pearls: number) => `${plural(pearls, 'Pearl')}. Shall we?`,
    yesTitle: (item: string) => `${capital(theItem(item))} is ours`,
    incoming: (name: string) => `${name} spotted this. Shall we?`, outgoing: (name: string) => `Waiting for ${name}'s yes`,
    approving: 'One moment', later: 'Saving this one for later',
    yes: "Yes, let's", notNow: 'Not this tide', withdraw: 'Never mind',
    funds: 'Not enough Pearls yet. It will keep.', gone: 'That one is already settled.',
  },

  feedPearl: (item: string) => `brought home ${theItem(item)}`,

  gift: {
    title: (partner: string) => `A parcel for ${partner}`,
    items: 'What goes in', itemsHint: 'Up to three things', wrap: 'Wrapping', note: 'A note', notePlaceholder: 'Say something small',
    empty: 'Nothing to wrap yet.', emptyBody: 'The market has ideas.', toMarket: 'To the market',
    when: 'When', now: 'Now', timed: 'Pick a time', rainy: 'A rainy day',
    whenField: 'Arrives', timedHint: (partner: string) => `It turns up in ${partner}'s pocket by itself.`,
    rainyHint: (partner: string) => `It waits quietly and turns up when ${partner} logs a rough day. You won't be told when. That's the point.`,
    left: (n: number) => (n === 0 ? 'Three parcels today already. More room on the next tide.' : `${plural(n, 'parcel')} left today`),
    send: 'Send it off', worn: "You're wearing this. It comes off when you wrap it.",
    boughtToGive: 'Bought to give', keepIt: 'Keep it for myself',
    sentNow: (partner: string) => `Tucked into ${partner}'s pocket.`, sentTimed: (date: string) => `It will arrive on ${date}.`,
    sentRainy: 'Tucked away for a rainy day.', offline: "It will set off when you're back in signal.",
    three: 'Three things is a full parcel.', done: 'Done', failed: "That didn't set off. Everything is still yours.",
    error: {
      'unknown-item': "One of these isn't something we know how to wrap.", unpaired: 'A parcel needs somebody to go to. It opens up as soon as your partner has joined.',
      'not-giftable': 'One of these is staying put, so it cannot be wrapped.', 'too-many': 'Pick one, two or three things.',
      'note-too-long': 'The note is a little long for the parcel. 140 letters fit.', 'bad-time': 'Pick a time a few minutes from now, up to a year ahead.',
      'daily-limit': 'Three parcels today already. More room on the next tide.', 'not-yours': 'One of these has moved on already.',
      'not-in-pocket': 'That parcel is not in your pocket.', 'key-required': 'That one could not be wrapped.',
    },
  },
  notifyGift: "Something's in your pocket",

  pocket: {
    label: 'Your pocket', empty: "Pocket's empty. Room for something.", arrived: 'Something new in your pocket.',
    parcel: (from: string) => `A parcel from ${from}`, rainy: 'Tucked away for a day like this',
  },
  reveal: {
    from: (name: string) => `From ${name}`, open: 'Untie it', hold: 'Tap to untie, or hold to take your time.',
    rainyTitle: 'Tucked away for a day like this.', rainyBody: 'Open it now, or keep it for later.', later: 'Keep it for later',
    kept: 'Kept for a rainy day. The weather has been kind, so here it is.',
    thanks: (name: string) => `Send ${name} something back, if you like`, thanked: (kind: string) => `${kind} sent.`, thankFailed: "That didn't go out. Try once more.",
    wear: 'Wear it', place: 'Find it a spot', done: 'Done', gone: 'This parcel has nothing left in it.',
    noteFrom: (name: string) => `${name} wrote`,
  },
  thanks: {
    'paw-squeeze': 'Paw squeeze', 'nose-boop': 'Nose boop', 'happy-spin': 'Happy spin', 'shell-clink': 'Shell clink',
  } satisfies Record<ThanksKind, string>,
  thanksNotify: (name: string, kind: ThanksKind) => `${name} sent ${THANKS_PHRASE[kind]} for the parcel`,
  partner: 'your otter',
} as const;

const THANKS_PHRASE: Record<ThanksKind, string> = {
  'paw-squeeze': 'a paw squeeze', 'nose-boop': 'a nose boop', 'happy-spin': 'a happy spin', 'shell-clink': 'a shell clink',
};
