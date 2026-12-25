// Wave presets (fixed; no free text) and sender-side confirmation lines.
// Wave copy never contains "waiting", "still", "yet", "haven't" or a question.
import type { WavePreset } from '../types';

export const WAVE_PRESETS: Record<WavePreset, { emoji: string; tile: string; line(name: string): string }> = {
  wave: { emoji: '👋', tile: 'A wave', line: (name) => `${name} waved` },
  splash: { emoji: '💦', tile: 'A splash', line: (name) => `${name} splashed you` },
  'paw-tap': { emoji: '🐾', tile: 'A paw tap', line: (name) => `A paw tap from ${name}` },
  'left-you-something': { emoji: '🎁', tile: 'Left you something', line: (name) => `${name} left you something` },
};
export const WAVE_PRESET_IDS = Object.keys(WAVE_PRESETS) as WavePreset[];

export const WAVE_SENT_LINES = [
  'Off it goes',
  'Splash delivered',
  'Sent with both paws',
  'Riding the next ripple',
  'On its way across the water',
  'Launched',
];
