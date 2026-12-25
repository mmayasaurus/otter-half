// The Both Ways deck: nine corners of a person, 240 cards. Loaded lazily by decks.ts.
import type { KyCard } from '../types';
import { CHILDHOOD } from './me-childhood';
import { COMFORTS } from './me-comforts';
import { DREAMS } from './me-dreams';
import { FAVOURITES } from './me-favourites';
import { FEARS } from './me-fears';
import { FOOD } from './me-food';
import { HABITS } from './me-habits';
import { PEEVES } from './me-peeves';
import { PLAY } from './me-play';

export const ME_CARDS: KyCard[] = [
  ...FOOD, ...COMFORTS, ...CHILDHOOD, ...HABITS, ...FAVOURITES, ...PEEVES, ...DREAMS, ...FEARS, ...PLAY,
];
