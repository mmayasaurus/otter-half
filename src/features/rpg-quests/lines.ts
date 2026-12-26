// The Slate's own voice: Marigold's handwriting. Short, dry, warm. Rude about paperwork, never about a person.
import type { Id } from '@/kits/rpg-engine';

/** 6.1 Line of the day. */
export const DAY_LINES: readonly string[] = [
  'Three jobs. Not one of those is the ferry.',
  'Written in chalk, so do not lean.',
  'Anything already ticked was you.',
  'Form 9-C covers all of this. Nobody has Form 9-C.',
  'Low tide at some point. High tide at another.',
  'The biscuit audit is ongoing.',
  'Small things. That is the whole method.',
  'Please return the good pen. Any good pen.',
  'I sharpened the chalk. It did not help.',
  'All jobs are optional. So is the comma.',
  'The wind took one form. It may keep it.',
  'Today is a Tuesday in spirit.',
  'Handwriting by me. Smudges by the weather.',
  'The slate is level. The floor is a rumor.',
  'Somebody dusted. Investigations continue.',
  'Tea first. The jobs are used to it.',
  'New sponge. It thinks highly of itself.',
  'There is a system. It is mostly string.',
  'Gulls may not sign for things. Again.',
  'If in doubt, coil something.',
  'This list was longer. I sat on it.',
  'Nothing here is urgent. I checked twice.',
  'The kettle has been promoted.',
  'One of these is easy. I forget which.',
  'Please do not feed the filing cabinet.',
  'Weather: some. Forecast: more of it.',
  'I found the ladder. It was not lost.',
  'Stamps dry, morale damp. Please swap.',
  'A tidy list is a kind of hug. Do not quote me.',
  'The inkwell is empty and very proud.',
  'Bring back what you borrow. Or a better one.',
  'I drew a box. Then I drew a tick in it. Bliss.',
  'Knots welcome. Questions about knots, less so.',
  'The minutes were taken. The hour wants a word.',
  'My other slate is a roof.',
  'Approved by a committee of one and a biscuit.',
  'The good chalk is for Fridays and heroes.',
  'Every job on here is somebody\'s favorite.',
  'Mind the step. It is new and very keen.',
  'Fray helped with this. You can tell by the loops.',
];
/** While a flag is up. */
export const FLAG_DAY_LINES: readonly string[] = [
  'There is a flag up. It is waving at you in particular.',
  'Flag up. I ironed it, so somebody look.',
  'A flag! I have put down my tea for this.',
  'Something is flapping, and it is good news.',
  'An island would like a word. A nice one.',
  'Flag spotted. Nobody is in trouble.',
  'There is a flag. It has practiced.',
  'Good news on a stick. See below.',
  'A flag is up. The jobs can shuffle along.',
  'Somebody put bunting on a mop. It counts.',
  'One flag, freshly hoisted, slightly smug.',
  'Somebody out there is showing off for you.',
];
/** Once every line is tied. */
export const EVENING_LINES: readonly string[] = [
  'Every line lit. The chalk still works.',
  'All tied. I kept the slate up, for company.',
  'The harbor is whole. The biscuits are not.',
  'Quiet evening. I have written it down.',
  'You can see every light from this door.',
  'Nothing needs saving. The gutter needs a look.',
  'The map is finished. The kettle never is.',
  'Good evening. The big work is done. Hello.',
  'I dusted the brass. It shows all ten lights.',
  'Jobs for the pleasure of it. My favorite sort.',
];

/** 6.2 After filing a job. */
export const STAMP_LINES: readonly string[] = [
  'Filed. In a drawer. With the others.',
  'Received, stamped, admired briefly.',
  'That one was real work. I checked.',
  'Filed under Done, which is a nice drawer.',
  'Form accepted. The pen was not returned.',
  'Marigold nodded. Do not tell anyone.',
  'Stamped. The table felt that one.',
  'Lovely clean edges. On the form, I mean.',
  'In it goes. The drawer says thank you.',
  'Accepted without a single follow-up question.',
  'I would frame it, but then I could not file it.',
  'Signed, sealed, slightly smudged.',
  'That is one box ticked. I heard it tick.',
  'Correct in every way that I can measure.',
  'Filed between Dinghies and Doubt.',
  'The stamp enjoyed that. So did I, officially.',
  'Done properly. There is no form for how rare that is.',
  'Chalk off, paper on, kettle next.',
  'Thank you. The cabinet has made room.',
  'Noted in ink. The good ink.',
];

/** 6.3 After a pair form. `{a}` and `{b}` are the two of you. */
export const PAIR_LINES: readonly string[] = [
  'Two signatures. The form looks better for it.',
  'Both halves received. A good fit, which saves glue.',
  'Signed twice. This is legally a duet.',
  '{a} and {b}. In that order, and also the other one.',
  'Countersigned. The chalk is showing off.',
  'Two names, one line. I did not have to draw a second.',
  'A matching pair. I have put away the ruler.',
  '{a} and {b} again. I am having a stamp made.',
  'Half and half. I weighed both. The scales hummed.',
  'Filed in the nice drawer, the one with the lining.',
  'The two of you have very agreeable margins.',
  'One form, four paws. Within regulations.',
];

/** 6.5 What the giver says when an errand is done. */
export const CLOSINGS: readonly string[] = [
  'Well. That is that, and better than it was.',
  'I would have managed. It would not have been as nice.',
  'Thank you. I have written it down so I cannot deny it.',
  'Off you go. There would be biscuits, if there were biscuits.',
  'I had a speech ready. It was mostly this: thank you.',
  'That has been on my mind and is now off it. Mind the gap.',
  'You did that as if it were nothing. I saw. It was not.',
  'If anybody asks, I was calm the whole time.',
  'Good. Good! I am going to go and sit down about it.',
  'You two may borrow the good ladder. That is not said lightly.',
];

/** `{title}`, `{region}`, and for the first four `{a}` and `{b}`. */
export const FEED_BOTH: readonly string[] = [
  '“{title}” is settled at {region}. {a} and {b} did it in halves.',
  '{a} and {b} finished “{title}” at {region}. Both halves fit.',
  '“{title}”: done, by {a} and {b}, to the relief of {region}.',
  '{region} thanks {a} and {b} for “{title}”. There was nearly a parade.',
];
export const FEED_ONE: readonly string[] = [
  '“{title}” is settled at {region}. Everyone is pleased and one person admits it.',
  'Good news from {region}: “{title}” is done and dusted.',
  '“{title}” is settled. {region} has put the kettle on about it.',
  'A favor done at {region}: “{title}”. The form was hardly smudged.',
];

/** 6.6 Under a flag. */
export const FLAG_LINES: readonly string[] = [
  'Something nice happened, and it would like to be seen.',
  'No hurry. It is a very patient flag.',
  'The whole place was tidied specially. Pretend not to notice.',
  'It is a small thing, and somebody is very proud of it.',
  'Word is it went rather well.',
  'You left it better. It has gone and got better still.',
  'You were asked for by name. Both names.',
  'Nothing is wrong. That is the news.',
  'It takes about a minute, and there may be cake.',
  'Somebody has been practicing how to tell you this.',
  'The flag is a tea towel. The feeling is genuine.',
  'One look, one wave, home by supper.',
];
export const REGION_FLAG_LINES: Readonly<Record<Id, string>> = {
  'pebble-harbor': 'The harbor has a flag up. It has been straightened twice.',
  'greenhush': 'A flag over the kelp. It has been pruned to a point.',
  'the-mutterings': 'A flag in the marsh. Everybody is whispering about it.',
  'tin-whistle-cliffs': 'A flag on the cliffs, sent first class.',
  'ledger-shoals': 'A flag on the shoals, with a label, a number and a receipt.',
  'emberglass-springs': 'A flag at the springs. It is warm to the touch.',
  'the-becalm': 'A flag in the Becalm, and it is actually moving.',
  'winterline': 'A flag up north. Somebody knitted it.',
  'belowdecks': 'A flag Belowdecks, on a very short pole.',
  'the-first-mooring': 'A flag at the First Mooring. It has a porch light on.',
};
/** For the partner's daily digest. */
export const DIGEST_LINE = '{region} has a flag up on the Slate. It keeps.';

const NTH = ['second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'] as const;
const FIFTIES = ['fifty', 'a hundred', 'a hundred and fifty', 'two hundred', 'two hundred and fifty', 'three hundred', 'three hundred and fifty', 'four hundred', 'four hundred and fifty'] as const;
/** Marigold's line for every fiftieth form between the two of you, or null. */
export function drawerLine(total: number): string | null {
  if (total <= 0 || total % 50) return null;
  const i = total / 50 - 1;
  return FIFTIES[i] ? `That is ${FIFTIES[i]}. I have opened a ${NTH[i]} drawer.` : 'I have opened another drawer. There is a corridor now.';
}
