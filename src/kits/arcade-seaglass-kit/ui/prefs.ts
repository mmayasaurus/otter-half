import { useMySetting } from '@/core/services';

/** This member's own display preferences, synced across their devices and hidden from their partner. */
export function useSgPrefs(): { hints: boolean; bigGlyphs: boolean } {
  const [hints] = useMySetting<boolean>('arcade-seaglass-kit.hints', true);
  const [bigGlyphs] = useMySetting<boolean>('arcade-seaglass-kit.bigGlyphs', false);
  return { hints, bigGlyphs };
}
