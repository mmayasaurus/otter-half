import { CARDS } from './cards';
import type { SplashId } from '../logic/types';

export const HOW_TO_BASICS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'Five splashes, five skills', body: 'Each one is a tiny duel worth up to 1,000. Most splashes takes the knot.' },
  { title: 'Side by side', body: 'You each play on your own screen. Only scores travel, so a slow connection changes nothing.' },
  { title: 'Comfort levels', body: 'They widen your own windows and never change the prompts. They\'re shown openly.' },
  { title: 'Stepping away', body: 'Step away mid-splash and yours starts over with new prompts. It costs nothing.' },
  { title: 'Two phones, two feels', body: 'Phones differ a little. Comfort levels are there to even things out.' },
];

const ORDER: readonly SplashId[] = ['quick-paws', 'heave-ho', 'number-nibbles', 'shell-count', 'thumb-type', 'tide-order'];
export const HOW_TO_SPLASHES = ORDER.map((id) => ({ id, icon: CARDS[id].icon, title: CARDS[id].title, body: CARDS[id].howTo.join(' ') }));
