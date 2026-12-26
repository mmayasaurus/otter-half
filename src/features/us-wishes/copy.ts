// The words (spec 6.5). Lines that carry a promise are exact and live only here.
import type { PriceBand, StashStatus } from './types';

const n1 = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
/** A name at the start of a sentence; it matters for "your partner". */
const cap = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

export const COPY = {
  partner: 'your partner',
  gone: { title: 'This one drifted off', body: 'It may have been removed, or the link is an old one.' },
  sky: {
    up: (n: number) => `${n1(n, 'dream', 'dreams')} up there`,
    made: (n: number) => `✨ ${n} made real`,
    empty: "Nothing up there yet. What's one thing you'd love to do together, someday?",
  },
  add: { already: 'Already up there', open: 'Open it', anyway: 'Add anyway' },
  spark: { all: "That's the whole bank. The rest is up to you two." },
  asked: (name: string, title: string) => `${cap(name)} says you two did this: ${title}`,
  both: (name: string) => `You and ${name} both want this`,
  photo: {
    offline: 'Photos need a connection. Save now and add it later.',
    failed: "The photo didn't make it. Try again, or save without it.",
  },
  made: { empty: 'Your first line gets drawn when you do your first one. No hurry, stars keep.', header: (n: number) => `${n1(n, 'dream', 'dreams')} made real` },
  lists: {
    canRead: (name: string) => `${cap(name)} can read this list.`,
    canReadLater: 'Your partner will be able to read this list.',
    emptyMine: (name: string) => `What would make you grin? Big, small or silly. ${cap(name)} can peek whenever they like.`,
    emptyTheirs: (name: string) => `${cap(name)}'s list is empty for now.`,
    hints: 'Three hints at a time keeps them juicy. Swap one?',
    gotTitle: (name: string) => `Mark it as yours? ${cap(name)} can't tell you if they had plans for it.`,
    gotYes: 'Yes, I have it',
    gotNo: 'Leave it on',
  },
  onIt: {
    title: "Your secret's safe",
    body: (name: string) => `${cap(name)} won't see this mark, now or later. If they get it themselves or take it off the list, you'll see that in your stash.`,
    ok: 'Good',
    on: 'On it · only you can see this',
    hasIt: (name: string) => `${cap(name)} has got this one already`,
    off: (name: string) => `${cap(name)} took this off the list`,
    was: (title: string) => `Used to say: ${title}`,
  },
  lid: {
    title: 'Your stash', lift: 'Lift the lid', covered: 'Stash covered',
    note: "This keeps it off your screen when someone's nearby. It isn't a lock, so keep your phone's own lock on.",
  },
  stash: {
    empty: (name: string) => `Heard them say 'oh, I love those'? Drop it in here. ${cap(name)} will never see this chest, not even that you've used it.`,
    between: 'Between you and the chest',
    hasStory: (name: string) => `${cap(name)} has the story`,
    why: (name: string) => `If you like, ${name} can read this after the day. Only if you say so.`,
    money: "Couldn't read that amount",
  },
  give: {
    only: "They'll see only this card. Never your notes or your budget.",
    solo: 'Saved. When your partner joins, you can show them the story.',
  },
  gift: {
    back: 'This removes the card and its keepsake for both of you. The gift stays in your chest.',
    none: 'Stories behind your gifts end up here, once you decide to tell them.',
  },
  notify: {
    doneTitle: (name: string) => `${cap(name)} says you two did it`,
    doneBody: (title: string) => `${title}. Were you there too?`,
    giftTitle: (name: string) => `${cap(name)} has a story for you`,
    giftBody: "It's about something you unwrapped.",
  },
};

export const BAND: Record<PriceBand, string> = { small: 'Small change', treat: 'A nice treat', splurge: 'A proper splurge', dreamy: 'Just dreaming' };
export const STATUS: Record<StashStatus, string> = { idea: 'Idea', got: 'Got it', wrapped: 'Wrapped', given: 'Given' };

export const possessive = (name: string): string => `${name}'s`;
export const inDays = (n: number): string => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 0 ? `in ${n} days` : n === -1 ? 'yesterday' : `${-n} days ago`);
export const monthYear = (at: number): string => new Date(at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
