// The pack index: meta only, always loaded (about 3 KB). Counts and depth ranges are the v1 volumes of spec
// section 6.1; content.test.ts proves every pack file matches its line here.
import type { Pack } from '../types';

export const PACKS: Pack[] = [
  { id: 'daily-splash', kind: 'daily', title: 'Daily Splash', emoji: '💦', depths: [1, 1], count: 231,
    blurb: 'Quick, silly, low-effort. A toe in the water.' },
  { id: 'daily-wade', kind: 'daily', title: 'Daily Wade', emoji: '🌊', depths: [2, 2], count: 147,
    blurb: 'Memories, opinions and small appreciations.' },
  { id: 'daily-swim', kind: 'daily', title: 'Daily Swim', emoji: '🏊', depths: [3, 3], count: 42,
    blurb: 'Hopes, worries and what you need. Once a week at most.' },

  { id: 'deck-low-tide', kind: 'deck', title: 'Low Tide', emoji: '🐚', depths: [1, 2], count: 48,
    blurb: 'Easy openers for when you just want to wander and chat.' },
  { id: 'deck-mischief', kind: 'deck', title: 'Mischief', emoji: '🦦', depths: [1, 2], count: 48,
    blurb: 'Playful hypotheticals. Best asked out loud, with snacks.' },
  { id: 'deck-how-we-got-here', kind: 'deck', title: 'How We Got Here', emoji: '🗺️', depths: [1, 3], count: 40,
    blurb: 'Your own story, retold from both sides.' },
  { id: 'deck-field-notes', kind: 'deck', title: 'Field Notes', emoji: '🔎', depths: [1, 3], count: 40,
    blurb: 'Noticing each other. Small observations, kindly reported.' },
  { id: 'deck-small-hours', kind: 'deck', title: 'Small Hours', emoji: '🌙', depths: [1, 4], count: 40,
    blurb: "Curiosity about each other's inner weather." },
  { id: 'deck-kitchen-table', kind: 'deck', title: 'Kitchen Table', emoji: '🫖', depths: [1, 3], count: 40, needs: 'home',
    blurb: 'Home, routines and the art of sharing space.' },
  { id: 'deck-map-room', kind: 'deck', title: 'The Map Room', emoji: '🧭', depths: [2, 4], count: 40, needs: 'future',
    blurb: 'Where you are heading, in pencil rather than ink.' },
  { id: 'deck-shop-talk', kind: 'deck', title: 'Shop Talk', emoji: '🧰', depths: [1, 3], count: 36, needs: 'work',
    blurb: 'How you spend your days, and how you would like to.' },
  { id: 'deck-weather-report', kind: 'deck', title: 'Weather Report', emoji: '⛅', depths: [2, 4], count: 40,
    blurb: 'Feelings, stress and what support looks like.' },
  { id: 'deck-roots-and-rings', kind: 'deck', title: 'Roots & Rings', emoji: '🌳', depths: [2, 4], count: 36, needs: 'family',
    blurb: 'Where each of you comes from, and what you carried along.' },
  { id: 'deck-loose-change', kind: 'deck', title: 'Loose Change', emoji: '🪙', depths: [2, 4], count: 36, needs: 'money',
    blurb: 'What money means to each of you, minus the spreadsheet.' },
  { id: 'deck-across-the-water', kind: 'deck', title: 'Across the Water', emoji: '⛵', depths: [1, 3], count: 40,
    blurb: 'Made for when you are in two different places.' },

  { id: 'checkin-warmth', kind: 'check-in', title: 'Warmth first', emoji: '☀️', depths: [1, 2], count: 14,
    blurb: 'Appreciation, before anything else.' },
  { id: 'checkin-week', kind: 'check-in', title: 'The week ahead', emoji: '🗓️', depths: [1, 2], count: 12,
    blurb: 'What is coming up, and what would help.' },
  { id: 'checkin-ask', kind: 'check-in', title: 'One ask', emoji: '🤲', depths: [2, 3], count: 8,
    blurb: 'A single wish each, phrased kindly.' },
  { id: 'checkin-close', kind: 'check-in', title: 'To close', emoji: '🎐', depths: [1, 1], count: 6,
    blurb: 'A light note to end on.' },

  { id: 'memory-firsts', kind: 'memory', title: 'Firsts', emoji: '🌱', depths: [1, 2], count: 20,
    blurb: 'The first time for everything, as you each remember it.' },
  { id: 'memory-small-things', kind: 'memory', title: 'Small things', emoji: '🧵', depths: [1, 2], count: 20,
    blurb: 'Tiny details worth keeping.' },
  { id: 'memory-laughs', kind: 'memory', title: 'Laughs', emoji: '😄', depths: [1, 1], count: 20,
    blurb: 'The ones you still cannot retell with a straight face.' },
  { id: 'memory-my-side', kind: 'memory', title: 'My side of it', emoji: '📎', depths: [1, 2], count: 20,
    blurb: 'One memory, two points of view.' },
];

/** Prompt id prefix → pack id ('ds-017' belongs to 'daily-splash'). */
export const PREFIX: Record<string, string> = {
  ds: 'daily-splash', dw: 'daily-wade', dm: 'daily-swim',
  lt: 'deck-low-tide', mi: 'deck-mischief', hw: 'deck-how-we-got-here', fn: 'deck-field-notes',
  sh: 'deck-small-hours', kt: 'deck-kitchen-table', mr: 'deck-map-room', st: 'deck-shop-talk',
  wr: 'deck-weather-report', rr: 'deck-roots-and-rings', lc: 'deck-loose-change', aw: 'deck-across-the-water',
  cw: 'checkin-warmth', ck: 'checkin-week', ca: 'checkin-ask', cc: 'checkin-close',
  mf: 'memory-firsts', ms: 'memory-small-things', ml: 'memory-laughs', my: 'memory-my-side',
};

export function prefixOf(packId: string): string | undefined {
  return Object.keys(PREFIX).find((k) => PREFIX[k] === packId);
}

export function packOfPromptId(promptId: string): string | undefined {
  const m = /^([a-z]{2})-\d{3}$/.exec(promptId);
  return m ? PREFIX[m[1]!] : undefined;
}

/** The meta a pack file hands to pack(): everything except what pack() computes. */
export function meta(id: string): Omit<Pack, 'count' | 'depths'> {
  const p = PACKS.find((x) => x.id === id);
  if (!p) throw new Error(`unknown pack ${id}`);
  const { count: _count, depths: _depths, ...rest } = p;
  return rest;
}
