// Sky kinds (8) and "would help" tags (7).
import type { HelpTag, SkyKind } from '../types';

export const SKY_KINDS: Record<SkyKind, { label: string; line: string }> = {
  sunny: { label: 'Sunny', line: 'Bright and easy' },
  breezy: { label: 'Breezy', line: 'Light, a bit restless' },
  cloudy: { label: 'Cloudy', line: 'Flat. Not much to report' },
  foggy: { label: 'Foggy', line: "Can't think straight" },
  drizzly: { label: 'Drizzly', line: 'A bit low' },
  stormy: { label: 'Stormy', line: 'Rough. Handle with care' },
  starry: { label: 'Starry', line: 'Calm and dreamy' },
  glowing: { label: 'Glowing', line: 'Full of love' },
};
export const SKY_KIND_IDS = Object.keys(SKY_KINDS) as SkyKind[];

export const HELP_TAGS: Record<HelpTag, { label: string; emoji: string }> = {
  company: { label: 'Company', emoji: '🫶' },
  space: { label: 'Some space', emoji: '🫧' },
  distraction: { label: 'A distraction', emoji: '🎈' },
  'listening-ear': { label: 'A listening ear', emoji: '👂' },
  snack: { label: 'A snack', emoji: '🥨' },
  hug: { label: 'A hug', emoji: '🤗' },
  cheering: { label: 'Cheering on', emoji: '📣' },
};
export const HELP_TAG_IDS = Object.keys(HELP_TAGS) as HelpTag[];

/** "would help: a snack" — the tag label in sentence position. */
export function helpLine(tag: HelpTag): string {
  const label = HELP_TAGS[tag]?.label ?? '';
  return `would help: ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}

/** Open Water suggestions the sky editor may offer (the label itself is free text). */
export const OPEN_WATER_EXAMPLES = ['Out with friends', 'Deep in a project', 'Long run', 'Family day', 'Solo adventure'];

/** "🌊 In open water: Long run · back around 18:30" */
export function openWaterLine(label: string, backAround?: string): string {
  return `🌊 In open water: ${label}${backAround ? ` · back around ${backAround}` : ''}`;
}
