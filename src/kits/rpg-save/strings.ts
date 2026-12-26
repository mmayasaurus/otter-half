// Every word this kit shows or sends. Voice: seaside warmth and dry maritime paperwork; an invitation, never a debt.
// No line says how long anything has been open, or what somebody has not done.
import type { Refusal, TellKind, WaitKind } from './types';

type Key =
  | `notice.${WaitKind}.${'title' | 'body'}`
  | `tell.${TellKind}.title` | 'tell.gift.body'
  | `feed.${'hero' | 'level' | 'station' | 'chapter' | 'finale' | 'splice-book'}`
  | `refusal.${Refusal}`
  | `gate.${'title' | 'update.title' | 'update.body' | 'update.refresh' | 'update.home' | 'loading'}`
  | `steps.${'none' | 'free' | 'some' | 'full'}`
  | `fork.${'waiting' | 'agreed' | 'turn' | 'coin' | 'solo'}`
  | `station.${'workbench' | 'galley' | 'chart-table' | 'glasshouse' | 'bunkroom' | 'hearth'}`
  | `switch.${'knottier' | 'open-table' | 'deep-coals'}.${'title' | 'blurb'}`
  | 'hero.fray';

export const STRINGS: Record<Key, string> = {
  'notice.plan.title': 'A plan in a shell',
  'notice.plan.body': '{hero} has sealed a move. Yours opens it.',
  'notice.vote.title': 'A fork in the line',
  'notice.vote.body': '{hero} has a favorite way at the fork. Which way looks good to you?',
  'notice.together.title': 'Saved you a spot',
  'notice.together.body': '{hero} found something worth two pairs of paws.',
  'notice.two-key.title': 'Half a thing, neatly labeled',
  'notice.two-key.body': '{hero} left half a thing on the Workbench. It is the right shape for yours.',
  'notice.kettle.title': 'The Kettle is asking',
  'notice.kettle.body': 'The Kettle asked a question and {hero} has answered. The lid lifts when you do.',

  'tell.gift.title': 'Something in your Kitbag',
  'tell.gift.body': '{hero} tucked in a present: {item}.',
  'tell.waymark.title': 'A note pinned to the map',
  'tell.errand-back.title': 'The errand is home, pockets full',
  'tell.flag-up.title': 'A flag is up on an island you know',

  'feed.hero': '{hero} was sworn in as a Tender. Two signatures, one paw print.',
  'feed.level': 'The Tenders reached party level {n}. Form 3-A (Notice of Getting Better at This) is filed.',
  'feed.station': '{station} at the Ropewalk is now level {n}. It smells of fresh rope.',
  'feed.chapter': 'A line is tied and lit. The island is looking pleased about it.',
  'feed.finale': 'The last line is tied. The whole sea is holding on.',
  'feed.splice-book': 'The Splice Journal is full, both halves of every page.',

  'refusal.offline': 'The lines need a connection for this one. Nothing is lost.',
  'refusal.needs-update': 'There is a newer chart. Refresh and carry on from here.',
  'refusal.not-found': 'That one has drifted off the map. Head back and pick another.',
  'refusal.not-yours': 'That belongs to your other half. Best ask nicely.',
  'refusal.stale': 'The sea moved while you tapped. Have another look.',
  'refusal.short': 'Not quite enough in the Kitbag yet.',
  'refusal.full': 'No room for another. Use one or put one back first.',
  'refusal.not-available': 'Not open just yet. The paperwork is on its way.',
  'refusal.invalid': 'That one does not fit here. Try another.',

  'gate.title': 'The Gentle Latitudes',
  'gate.loading': 'Unrolling the chart',
  'gate.update.title': 'Update to keep adventuring',
  'gate.update.body': 'Your other half is on a newer chart. Refresh and you are right back on the line.',
  'gate.update.refresh': 'Refresh',
  'gate.update.home': 'Back home',

  'steps.none': 'Three fresh Steps arrive with the morning. Walking together is always free.',
  'steps.free': 'Free while you are both here.',
  'steps.some': '{n} Steps in your pocket.',
  'steps.full': 'Your pockets are full of Steps. No rush, they keep.',

  'fork.waiting': 'Your pick is sealed. It opens the way soon, or sooner with a second pick.',
  'fork.agreed': 'Same way, both of you. Off you go.',
  'fork.turn': 'Two good ways. This fork goes to the one who followed last time.',
  'fork.coin': 'Two good ways. A coin was consulted and was quite sure.',
  'fork.solo': 'Your pick opens the way.',

  'station.workbench': 'The Workbench',
  'station.galley': 'The Galley',
  'station.chart-table': 'The Chart Table',
  'station.glasshouse': 'The Glasshouse',
  'station.bunkroom': 'The Bunkroom',
  'station.hearth': 'The Hearth',

  'switch.knottier.title': 'Knottier untanglings',
  'switch.knottier.blurb': 'Loose Ends hold on a little tighter. Same story, same finds, more rope.',
  'switch.open-table.title': 'Open table',
  'switch.open-table.blurb': 'You both see each plan while it is being made, before either of you seals it.',
  'switch.deep-coals.title': 'Deep Coals',
  'switch.deep-coals.blurb': 'The Kettle may ask its warmest questions. Passing is always free.',

  'hero.fray': 'Fray',
};

export type StringKey = Key;

/** The line for a key, with `{names}` filled in. */
export function t(key: Key, vars: Record<string, string | number> = {}): string {
  return STRINGS[key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

/** Cuts a text to `max` characters without splitting an emoji. */
export function clip(text: string, max: number): string {
  const chars = Array.from(text.trim());
  return chars.length <= max ? chars.join('') : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}
