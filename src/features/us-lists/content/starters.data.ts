// Bundled starter templates (spec 6.3): small on purpose, and nothing assumes a diet, drinking, children, pets or
// a shared home. "Bare essentials" is built from the packing data so nights and trip tags can shape it.
import type { ListKind, TemplateItem } from '../types';
import { BARE_ESSENTIALS } from './packing.data';

export interface Starter { id: string; title: string; emoji: string; kind: ListKind; items: readonly TemplateItem[] }

const plain = (...titles: string[]): TemplateItem[] => titles.map((title) => ({ title }));

export const STARTERS: readonly Starter[] = [
  {
    id: 'big-shop', title: 'Big shop basics', emoji: '🛒', kind: 'groceries',
    items: plain('milk of choice', 'eggs', 'bread', 'bananas', 'onions', 'garlic', 'tomatoes', 'pasta', 'rice', 'olive oil',
      'coffee or tea', 'something green', 'something sweet', 'loo roll'),
  },
  {
    id: 'cosy-night', title: 'Cosy night in', emoji: '🕯️', kind: 'groceries',
    items: plain('popcorn', 'something to dip', 'something fizzy', 'ice cream', 'a good chocolate', 'crackers',
      'a favourite cheese or spread', 'tea for later'),
  },
  {
    id: 'leaving', title: 'Leaving for a while', emoji: '🧳', kind: 'checklist',
    items: plain('windows shut', 'bins out', 'plants watered', 'fridge checked', 'heating turned down', 'chargers packed',
      'keys', 'tickets', 'lights off'),
  },
  {
    id: 'guests', title: 'Guests coming', emoji: '🛎️', kind: 'todo',
    items: plain('fresh towels out', 'clear the hallway', 'plan a meal', 'check for allergies', 'make up the spare bed or sofa',
      'stock up on breakfast things', 'find the spare key', 'pick something to do together'),
  },
  { id: 'essentials', title: 'Bare essentials', emoji: '🎒', kind: 'packing', items: BARE_ESSENTIALS },
];
