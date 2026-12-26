// Numbers (spec 4.1) and labels (spec 6.4). Pure data, no imports beyond types.
import type { AvoidableNeed, Depth, Heat, Mood, Topic } from './types';

export const CARD_MAX_LEN = 120;
export const TRIVIA_MAX_LEN = 140;
export const CUSTOM_MIN_LEN = 3;
export const CUSTOM_MAX_LEN = 140;
export const CUSTOM_FIELD_MAX = 60;
export const MAX_WAITING_BOTTLES = 30;
export const MAX_CUSTOM_PER_DECK = 300;
export const CUSTOM_RATE = 8;
export const GUARD = 20;
export const TRAIL = 20;
export const TONIGHT_TTL_MS = 28_800_000;
export const HISTORY_DAYS = 180;
export const DEAL_MAX = 30;
export const BUCKET_TARGET = 250;
export const CEREMONY_MIN_CARDS = 40;
export const UNDO_MS = 8000;
export const FLAGS_MAX = 500;
export const DEFAULT_HEAT_CAP: Heat = 1;
export const FOLLOW_UP_MAX_LEN = 80;
export const DAY_MS = 86_400_000;
/** Which switch rows the Comfort panel shows. Hot flips to true when the first Hot pack ships. */
export const TIERS_AVAILABLE: { warm: boolean; hot: boolean } = { warm: true, hot: false };

export const DEPTH_NAMES: Record<Depth, string> = { 1: 'Splash', 2: 'Wade', 3: 'Swim', 4: 'Dive' };
export const DEPTH_BLURBS: Record<Depth, string> = {
  1: 'light and quick',
  2: 'a bit more you',
  3: 'properly personal',
  4: 'the deep end, only when you both choose it',
};
export const HEAT_NAMES: Record<Heat, string> = { 0: 'Sweet', 1: 'Flirty', 2: 'Warm', 3: 'Hot' };

export const TOPICS: readonly Topic[] = ['family', 'loss', 'money', 'body', 'kids', 'faith', 'exes', 'health',
  'alcohol', 'work', 'conflict', 'intimacy'];
export const TOPIC_LABELS: Record<Topic, string> = {
  family: 'Family',
  loss: 'Loss and grief',
  money: 'Money',
  body: 'Bodies and looks',
  kids: 'Kids and having them',
  faith: 'Faith and belief',
  exes: 'Exes and past partners',
  health: 'Health, body and mind',
  alcohol: 'Drinking',
  work: 'Work',
  conflict: 'Disagreements between us',
  intimacy: 'Sex and intimacy',
};

export const MOODS: readonly Mood[] = ['playful', 'silly', 'cozy', 'nostalgic', 'dreamy', 'romantic', 'reflective',
  'grateful', 'competitive', 'adventurous'];
export const MOOD_LABELS: Record<Mood, string> = {
  playful: 'Playful',
  silly: 'Silly',
  cozy: 'Cozy',
  nostalgic: 'Nostalgic',
  dreamy: 'Dreamy',
  romantic: 'Romantic',
  reflective: 'Reflective',
  grateful: 'Grateful',
  competitive: 'Competitive',
  adventurous: 'Adventurous',
};

export const AVOIDABLE: readonly AvoidableNeed[] = ['movement', 'voice', 'camera', 'drawing'];
export const AVOID_LABELS: Record<AvoidableNeed, string> = {
  movement: 'Moving about',
  voice: 'Speaking aloud',
  camera: 'Taking photos',
  drawing: 'Drawing',
};

const ORDINALS = ['first', 'second', 'third'];
/** 'first tide', 'second tide', 'third tide', 'tide 4' … */
export function tideName(cycle: number): string {
  const c = Math.max(1, Math.floor(Number.isFinite(cycle) ? cycle : 1));
  return c <= ORDINALS.length ? `${ORDINALS[c - 1]} tide` : `tide ${c}`;
}

/** What the ceremony says: which tide has come in, and the bottles only when there are any to come. */
export function ceremonyText(deckTitle: string, cycle: number, withBottles: boolean): string {
  const name = tideName(cycle);
  const tide = name.startsWith('tide') ? `Tide${name.slice(4)}` : `The ${name}`;
  return `Every card in ${deckTitle} has had its turn. ${tide} is in: reshuffled${withBottles ? ', with a few more bottles in the mix.' : ' and ready.'}`;
}
