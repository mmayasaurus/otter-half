import type { Id, OriginDef, TemperamentDef, TraitId } from '@/kits/rpg-engine';

const origin = (id: Id, name: string, leanTrait: TraitId | 'any', memento: string, blurb: string): OriginDef =>
  ({ id, name, blurb, leanTrait, mementoId: `it-${memento}`, flag: `sys-origin-${id}` });

export const origins: OriginDef[] = [
  origin('deckhand', 'Ferry Deckhand', 'brawn', 'ticket-punch', 'Grew up coiling rope that belonged to other people.'),
  origin('clerk', 'Tide-Table Clerk', 'wits', 'pocket-tide-table', 'Knows when everything is due, including the sea.'),
  origin('stallholder', 'Night-Market Stallholder', 'heart', 'chipped-tea-tin', 'Sold tea to people who could not sleep. Listened a lot.'),
  origin('sorter', 'Mail Sorter', 'finesse', 'rubber-stamp', 'Could read any handwriting and find any door.'),
  origin('gleaner', 'Shoreline Gleaner', 'finesse', 'good-pebble', 'Walks the tideline and is rarely surprised by what turns up.'),
  origin('second-career', 'Second Career', 'any', 'old-work-badge', 'Did something else entirely for years. Mentions it rarely.'),
];

export const temperaments: TemperamentDef[] = [
  { id: 'steady', name: 'Steady', blurb: 'Says it once.' },
  { id: 'curious', name: 'Curious', blurb: 'Has a follow-up question.' },
  { id: 'bold', name: 'Bold', blurb: 'Already halfway there.' },
  { id: 'gentle', name: 'Gentle', blurb: 'Asks the knot first.' },
  { id: 'wry', name: 'Wry', blurb: 'Noticed, and will mention it later.' },
  { id: 'fussy', name: 'Fussy', blurb: 'Has a system.' },
  { id: 'dreamy', name: 'Dreamy', blurb: 'Was looking at the clouds, usefully.' },
  { id: 'sunny', name: 'Sunny', blurb: 'Thinks this is going well.' },
];
