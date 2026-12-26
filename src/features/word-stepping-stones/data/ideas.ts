// "Need an idea?" (spec 6.4): two banks with a small story between them. Every pair is tested against the real
// dictionary: crossable, par 2 to 7.
import type { Word } from '@/kits/word-kit';

export const IDEAS: readonly (readonly [Word, Word])[] = [
  'seed tree', 'wave sand', 'salt lime', 'kiss hugs', 'lost find', 'hike camp', 'wake doze', 'soup bowl',
  'dawn dusk', 'nest home', 'book read', 'raft cove', 'snow melt', 'moon tide', 'song tune', 'dish wash',
  'pack trip', 'lamp glow', 'toes sand', 'seal swim', 'gift bows', 'kite wind', 'coat hook', 'mist sail',
  'wood fire', 'star moon', 'yawn naps', 'cafe tart',
  'flour bread', 'sleep dream', 'shark whale', 'tides waves', 'party cakes', 'tents trail', 'paint brush', 'sands shore',
  'lunch snack', 'teach learn', 'smile laugh', 'stars skies',
].map((pair) => {
  const [near, far] = pair.split(' ');
  return [near, far] as const;
});
