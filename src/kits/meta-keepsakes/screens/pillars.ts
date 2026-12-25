import type { Tone } from '@/core/ui';
import { t } from '../strings';

export type Pillar = 'cove' | 'together' | 'play' | 'adventure' | 'raft';
export const PILLARS: readonly Pillar[] = ['cove', 'together', 'play', 'adventure', 'raft'];
const BY_PREFIX: Readonly<Record<string, Pillar>> = {
  pet: 'cove', us: 'together', word: 'play', arcade: 'play', table: 'play', party: 'play', rpg: 'adventure',
};
export const pillarOf = (moduleId: string): Pillar => BY_PREFIX[moduleId.split('-')[0]!] ?? 'raft';
export const pillarName = (p: Pillar): string => t(`numbers.${p}`);
export const pillarTone = (p: Pillar): Tone => (p === 'raft' ? 'primary' : p);
