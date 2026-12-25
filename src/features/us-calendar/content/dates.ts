// What each kind of key date starts from (spec 3.6, 6.6). No holiday is ever suggested.
import type { KeyDateKind } from '@/kits/us-common-kit';

export interface DatePreset {
  kind: KeyDateKind;
  label: string;
  emoji: string;
  yearly: boolean;
  /** the couple may switch "Every year" off */
  yearlyChoice?: boolean;
  /** {name} is the partner's display name; lines that need it are dropped while unpaired */
  titles: readonly string[];
}

export const DATE_PRESETS: readonly DatePreset[] = [
  { kind: 'anniversary', label: 'Anniversary', emoji: '🦦', yearly: true, titles: ['Our anniversary', 'First date', 'The day we met', 'Moving-in day'] },
  { kind: 'birthday', label: 'Birthday', emoji: '🎂', yearly: true, titles: ["{name}'s birthday", 'My birthday'] },
  { kind: 'custom', label: 'Our day', emoji: '🎏', yearly: true, yearlyChoice: true, titles: ['Our winter feast', 'Pancake day', 'First swim of the year', 'The big family lunch'] },
  { kind: 'countdown', label: 'Countdown', emoji: '⏳', yearly: false, titles: ['The trip', 'Concert night', 'Moving day', 'Last day of term'] },
  { kind: 'visit', label: 'Visit', emoji: '🧳', yearly: false, titles: ['Next time together', '{name} arrives', 'I arrive'] },
];
export const presetOf = (kind: KeyDateKind): DatePreset => DATE_PRESETS.find((p) => p.kind === kind) ?? DATE_PRESETS[2];
