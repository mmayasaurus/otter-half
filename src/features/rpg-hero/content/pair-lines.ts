import type { CallingId } from '@/kits/rpg-engine';

const ORDER: readonly CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];

/** What two Tenders are like together. Keyed by both Calling ids in display order. Up to 110 characters. */
export const PAIR_LINES: Readonly<Record<string, string>> = {
  'breakwater+breakwater': 'Two walls make a harbor.',
  'breakwater+whipcord': 'One holds the door, the other ties it shut. Neatly, and in that order.',
  'breakwater+weatherhand': 'One stands in the rain. The other apologizes for it and offers a bit of sun.',
  'breakwater+kelpwright': 'A broad back and a full thermos. People have crossed oceans with less.',
  'breakwater+lightkeeper': 'One plants both feet. The other makes sure there is light to stand in.',
  'breakwater+rigger': 'One leans on the thing until it holds. The other adds a hinge.',
  'whipcord+whipcord': 'Two quick answers to every question, and most of the time it is the same one.',
  'whipcord+weatherhand': 'First it rains, then somebody wrings it out. Laundry day, with excellent timing.',
  'whipcord+kelpwright': 'A quiet word, then good advice. Few Loose Ends hold out past the soup.',
  'whipcord+lightkeeper': 'A light goes on, a wick gets trimmed, without a voice being raised.',
  'whipcord+rigger': 'One lights the lantern, the other snips it straight. The shed has never looked so tidy.',
  'weatherhand+weatherhand': 'Two forecasts, both confident. Bring a hat and a second hat.',
  'weatherhand+kelpwright': 'Something warm to drink, and the weather to go with it.',
  'weatherhand+lightkeeper': 'Showers early, bright spells later. The bright spells sing.',
  'weatherhand+rigger': 'One changes the wind. The other had already built something that needed it.',
  'kelpwright+kelpwright': 'Two pots on one stove and a long, friendly talk about salt.',
  'kelpwright+lightkeeper': 'Soup by lamplight. Most trouble turns out to have been hungry.',
  'kelpwright+rigger': 'One bottles it, the other fits a tap. The harbor office has asked for two.',
  'lightkeeper+lightkeeper': 'Two lamps, one song, and a small debate about who takes the high part.',
  'lightkeeper+rigger': 'One finds the problem. The other has already built something for it.',
  'rigger+rigger': 'Nothing in the lodge will ever work normally again. It will work, though.',
};

export function pairKey(x: CallingId, y: CallingId): string {
  return ORDER.indexOf(x) <= ORDER.indexOf(y) ? `${x}+${y}` : `${y}+${x}`;
}
export const pairLine = (x: CallingId, y: CallingId): string => PAIR_LINES[pairKey(x, y)] ?? '';
