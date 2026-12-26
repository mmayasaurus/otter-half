import type { ShelfId } from '../types';

export interface ShelfInfo { id: ShelfId; name: string; blurb: string }
/** Small enough to load with the app; the questions themselves are a lazy file. */
export const SHELVES: ShelfInfo[] = [
  { id: 'morning', name: 'First Light', blurb: 'Before the day gets its hands on you.' },
  { id: 'night', name: 'Low Lamp', blurb: 'Putting the day down.' },
  { id: 'settle', name: 'Slack Water', blurb: 'For when things are loud.' },
  { id: 'lift', name: 'Sun on the Water', blurb: 'Small good things, looked at properly.' },
  { id: 'inward', name: 'Looking Down', blurb: 'What’s under the surface.' },
  { id: 'big', name: 'Open Sea', blurb: 'The long view.' },
  { id: 'us', name: 'The Two of Us', blurb: 'Thoughts about you two, kept by you.' },
];
export const shelfInfo = (id: ShelfId): ShelfInfo => SHELVES.find((s) => s.id === id) as ShelfInfo;
