// Soundscape definitions (names, blurbs, layers). Pure data: the WebAudio recipes live in ./scapes.
import type { SoundscapeDef, SoundscapeId } from '../types';

/** All six definitions. Only the ids in `BUILT_IDS` have a recipe in v1. */
export const ALL_SOUNDSCAPES: SoundscapeDef[] = [
  {
    id: 'swell',
    name: 'Swell',
    icon: '🌊',
    blurb: 'Slow surf breathing in and out against the kelp.',
    layers: [
      { id: 'wash', name: 'Wash', gain: 0.8 },
      { id: 'foam', name: 'Foam', gain: 0.35 },
      { id: 'deep', name: 'Deep hum', gain: 0.25 },
    ],
  },
  {
    id: 'drizzle',
    name: 'Drizzle on Kelp',
    icon: '🌧️',
    blurb: 'Soft rain on wide leaves, with the sea somewhere behind it.',
    layers: [
      { id: 'rain', name: 'Rain', gain: 0.6 },
      { id: 'drops', name: 'Drops', gain: 0.5 },
      { id: 'patter', name: 'Leaf patter', gain: 0.4 },
      { id: 'far-surf', name: 'Far surf', gain: 0.3 },
    ],
  },
  {
    id: 'grotto',
    name: 'Hush Grotto',
    icon: '🪨',
    blurb: 'A sea cave at slack water. Drips, and a lot of nothing.',
    layers: [
      { id: 'air', name: 'Cave air', gain: 0.5 },
      { id: 'drips', name: 'Drips', gain: 0.6 },
      { id: 'hum', name: 'Low hum', gain: 0.2 },
    ],
  },
  {
    id: 'fogbell',
    name: 'Fogbell',
    icon: '🔔',
    blurb: 'A harbour bell far off in thick fog. Nobody is in a hurry.',
    layers: [
      { id: 'fog', name: 'Fog', gain: 0.5 },
      { id: 'bell', name: 'Bell', gain: 0.4 },
      { id: 'lap', name: 'Lapping', gain: 0.45 },
    ],
  },
  {
    id: 'reed-wind',
    name: 'Reed Wind',
    icon: '🌾',
    blurb: 'Wind combing the reed bed above the holt.',
    layers: [
      { id: 'wind', name: 'Wind', gain: 0.7 },
      { id: 'reeds', name: 'Reeds', gain: 0.4 },
      { id: 'hollow', name: 'Hollow note', gain: 0.2 },
    ],
  },
  {
    id: 'night-glimmer',
    name: 'Night Glimmer',
    icon: '✨',
    blurb: 'Still water after dark, with small lights going on and off.',
    layers: [
      { id: 'water', name: 'Still water', gain: 0.4 },
      { id: 'glimmer', name: 'Glimmer', gain: 0.5 },
      { id: 'chirr', name: 'Night chirr', gain: 0.2 },
      { id: 'glow', name: 'Low glow', gain: 0.25 },
    ],
  },
];

/** The soundscapes with a synthesis recipe in v1. */
export const BUILT_IDS: SoundscapeId[] = ['swell', 'drizzle'];

/** Only the soundscapes that are built. */
export const SOUNDSCAPES: SoundscapeDef[] = ALL_SOUNDSCAPES.filter((s) => BUILT_IDS.includes(s.id));

/** Stop-after choices in seconds (5 min, 15 min, 30 min, 1 hour). `null` = play until stopped. */
export const STOP_AFTER_OPTIONS: number[] = [300, 900, 1800, 3600];

export function getSoundscape(id: SoundscapeId): SoundscapeDef | undefined {
  return SOUNDSCAPES.find((s) => s.id === id);
}
