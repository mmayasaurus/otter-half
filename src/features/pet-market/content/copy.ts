// Every other word of the market (spec 3, 6.3, 6.4). Nothing here hints that a thing is scarce or that time is short.
import type { ItemDef, ItemKind, ItemSource, Rarity } from '@/kits/pet-goods-kit';
import type { DeliverChoice, KeeperId } from '../logic/types';

const currency = (n: number, kind: 'shells' | 'pearls'): string => `${n} ${kind === 'shells' ? (n === 1 ? 'Shell' : 'Shells') : n === 1 ? 'Pearl' : 'Pearls'}`;

export const KIND_WORD: Partial<Record<ItemKind, string>> = {
  wearable: 'To wear', decor: 'For the Holt', blanket: 'For the Raft', keepsake: 'Keepsake', keepstone: 'Keepsake', postcard: 'Keepsake', wrap: 'Wrap',
};
export const RARITY_WORD: Record<Rarity, string> = { common: 'Everyday', uncommon: 'Nice find', rare: 'Rare', treasure: 'Treasure' };
export const SOURCE_HINT: Partial<Record<ItemSource, string>> = {
  voyage: 'Found on voyages.', 'tide-pool': 'A Tide Pool find.', season: "From a season's track, which waits for you.",
  wrack: 'Washes up on the wrack line.', loom: 'Woven on the Kelp Loom.', build: 'Built in the Holt.',
  keystone: 'Comes with a Keystone.', starter: 'Yours from the start.',
};
export const TABLE_NAMES = ['First table', 'Fresh table', 'Freshest table'] as const;
export const KEEPER_NAME: Record<KeeperId, string> = { quill: 'Quill', marigold: 'Marigold' };

export const COPY = {
  title: 'Tideline Market',
  footer: 'Nothing here is ever the last one. Everything comes round again.',
  offline: 'Offline. Looking is free; buying waits for a connection.',
  offlineBuy: 'Buying needs a connection. Browsing, hearts and try-ons work anywhere.',
  newDay: 'A new day at the market.',
  failed: "That didn't go through, and nothing was spent. Try again in a moment.",
  heartFailed: "That heart didn't stick. Try again in a moment.",
  back: 'Back to the stall',
  unknown: "That one isn't on any shelf we know. Back to the stall?",
  short: (n: number, kind: 'shells' | 'pearls') => `The raft is ${currency(n, kind)} short for this one. It'll keep.`,
  price: currency,
  wallet: (shells: number, pearls: number) => `The raft has ${currency(shells, 'shells')} and ${currency(pearls, 'pearls')}`,

  stall: {
    welcomeReason: 'A welcome basket',
    welcome: 'New neighbours! Here are a few Shells to start you off. Look as long as you like.',
    out: {
      quill: 'Quill is out combing the wrack for stock. Marigold has the whole table today.',
      marigold: 'Marigold is off trimming her garden. Quill has the whole table today.',
    } satisfies Record<KeeperId, string>,
    bothOut: 'Out combing the wrack for stock. The staples are still on their shelf.',
    pocket: "Something's in your pocket.",
    tables: 'Tables out today',
    ask: 'Ask for a fresh table',
    askHelp: 'One each per day. The earlier tables stay out.',
    familiar: 'Mostly familiar today. The earlier tables stay out.',
    askFailed: "The cloth got tangled. Try again in a moment.",
    asked: "You've asked for today's fresh table.",
    allOut: 'Every table is out today.',
    partnerFresh: 'Quill and Marigold laid out a fresh table.',
    dismiss: 'Leave it for later',
    more: 'More of the market',
    staples: 'Staples', staplesSub: 'Always here',
    wishes: 'Wishes', wishesSub: 'Three hearts each', wishesNew: 'Something new on it',
    says: (keeper: KeeperId) => `${KEEPER_NAME[keeper]} says`,
    side: { quill: "Quill's side: to wear", marigold: "Marigold's side: for the Holt" } satisfies Record<KeeperId, string>,
    keeper: (keeper: KeeperId) => `${KEEPER_NAME[keeper]}, ${keeper === 'quill' ? 'a decorator crab dressed in the stock' : 'a bright orange garibaldi with a kelp duster'}`,
  },
  card: {
    yours: 'Yours', raft: 'In the Raft',
    partnerHas: (name: string) => `${name} has one`,
    onTheirs: (name: string) => `On ${name}'s wishes`,
    wished: 'on your wishes', ownYours: 'yours', ownRaft: 'in the Raft',
  },
  staples: {
    title: 'Staples', subtitle: 'Always here', kinds: 'Kind of staple', wear: 'To wear', holt: 'For the Holt',
    empty: 'Nothing plain on this shelf yet. The tables have more.',
  },
  item: {
    title: 'A closer look',
    table: (label: string) => `On today's ${label.toLowerCase()}.`,
    staple: 'A staple. Always here.',
    pearl: 'From the Pearl shelf: for the two of you.',
    held: "Kept behind the counter while it's on a wish list. No rush.",
    away: 'Not on the tables today. It comes round again. Everything here does.',
    unsold: "This one isn't sold here.",
    wardrobe: 'In your wardrobe.', haveOne: 'You have one of these.', raftHas: 'The Raft has this.',
    partnerHas: (name: string) => `${name} has one of these.`,
    wish: (item: string) => `Wish for the ${item}`, unwish: (item: string) => `${item} is on your wishes. Remove?`,
    colour: 'Colour', plain: 'As found',
    tryOn: 'Try it on', on: (otter: string) => `On ${otter}`,
    compare: 'Tap to compare', compareLabel: (otter: string) => `Compare ${otter} with and without it`,
    wearing: (otter: string, item: string) => `${otter} wearing the ${item}`, asNow: (otter: string) => `${otter} as they are now`,
    sound: (item: string) => `Hear the ${item}`,
    forMe: 'Get it for me', another: 'Get another', forRaft: 'For the Raft', wrap: (name: string) => `Wrap it for ${name}`,
    pearlOpen: 'Get it for the Raft', pearlAsk: (name: string) => `Ask ${name}`,
    twoOtters: 'This one is made for two otters.',
    giftsLater: 'Gifts open up once your partner joins the Raft.',
    fromSet: (name: string) => `From ${name}`,
  },
  bought: {
    mine: "It's yours.", raft: "It's yours, both of you.", putOn: 'Put it on', place: 'Place it in the Holt', later: 'Later',
    on: 'Suits you.', putOnFailed: "It wouldn't quite go on. It's safe in your wardrobe.",
  },
  wishes: {
    title: 'Wishes', tabs: 'Whose wishes', mine: 'Mine', theirs: (name: string) => `${name}'s`, partnerTab: "Your partner's",
    helper: (name: string) => `Heart up to three things. They're kept behind the counter for you both, and ${name} can see them.`,
    helperAlone: "Heart up to three things. They're kept behind the counter for you.",
    hint: 'Heart something on the tables.', free: 'A free peg', getIt: 'Get it',
    remove: (item: string) => `Take the ${item} off my wishes`,
    wrapIt: 'Wrap it', wrapFor: (item: string) => `Wrap the ${item}`, look: (item: string) => `Look at the ${item}`,
    wrappedOn: (date: string) => `You wrapped this on ${date}.`,
    secret: "They won't know until it's in their pocket.",
    stash: 'Bought to give, not wrapped yet',
    emptyTitle: (name: string) => `No wishes on ${name}'s shelf right now.`,
    emptyBody: 'The tables are the same on both your phones, so you can always ask what caught their eye.',
    browse: 'Browse the stall',
    gate: 'Gifts open up once your partner joins the Raft.',
    fullTitle: 'Your three wishes are full. Swap one out?', swap: (item: string) => `Swap out the ${item}`, keep: 'Keep these three',
  },
  gift: {
    title: 'Wrap it up', for: (name: string) => `For ${name}`,
    note: 'A line to go with it (optional)', noteLeft: (n: number) => (n === 0 ? 'The note is full.' : `${n} characters left.`),
    wrap: 'Wrapping', delivery: 'Delivery',
    now: 'Now', at: 'At a time', rainy: 'Rainy day',
    nowHelp: (name: string) => `Straight to ${name}'s pocket.`, atHelp: 'It waits here until then.',
    rainyHelp: "Tucked away for a rough day. It finds its own way to their pocket, or arrives in a month, whichever is first. You won't be told when.",
    arrives: 'Arrives',
    early: 'Pick a time at least ten minutes from now.', late: 'Sixty days ahead is as far as the shelf reaches.',
    hasDecor: (name: string) => `${name} already has one of these. A second one with your note is still a nice thing.`,
    hasWearable: (name: string) => `${name} already has this one.`, otherColour: 'Another colour would be new.',
    secret: "Paid from the raft's Shells. The wallet won't say what for.",
    send: 'Wrap it', ribbon: 'The wrapping table is out of ribbon for today.',
    sentNow: 'On its way.', sentLater: 'Tucked away for later.', skip: 'Skip the wrapping',
    undone: "The wrapping came undone. It's waiting on your wishes page.",
  },
  asks: { title: 'Pearl asks', subtitle: 'For the two of you', empty: 'No asks waiting.', emptyBody: 'When one of you spots something for you both, it waits here.' },
  pearlBought: (me: string, item: string) => `${me} picked up the ${item} for you both.`,
} as const;

export const sentLine = (deliver: DeliverChoice): string => (deliver === 'now' ? COPY.gift.sentNow : COPY.gift.sentLater);

export function sourceHint(def: ItemDef): string {
  const hit = def.sources.find((s) => SOURCE_HINT[s]);
  return (hit && SOURCE_HINT[hit]) || COPY.item.unsold;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (day: string): [number, number, number] => {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  return [y, m, d];
};
/** 'Thursday 14 January' */
export function stallDate(day: string): string {
  const [y, m, d] = parts(day);
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${shortDate(day)}`;
}
/** '14 January' */
export function shortDate(day: string): string {
  const [, m, d] = parts(day);
  return `${d} ${MONTHS[m - 1]}`;
}
