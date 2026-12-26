import type { DreamCategory } from '../types';

export const CATEGORY: Record<DreamCategory, { emoji: string; label: string }> = {
  places: { emoji: '🧭', label: 'Places' },
  food: { emoji: '🍜', label: 'Food' },
  skills: { emoji: '🪡', label: 'Skills' },
  home: { emoji: '🪴', label: 'Home' },
  adventures: { emoji: '⛰️', label: 'Adventures' },
  'tiny-joys': { emoji: '🫧', label: 'Tiny joys' },
};
