import { useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';

export type RevealStyle = 'full' | 'quick';
export const useRevealStyle = () => useMySetting<RevealStyle>('arcade-daily-dip.revealStyle', 'full');
export const useOpenTogether = () => useMySetting<boolean>('arcade-daily-dip.openTogether', true);

/** The short ceremony: my choice, or the phone's reduced motion. */
export function useQuickReveal(): boolean {
  const reduced = useReducedMotion();
  return useRevealStyle()[0] === 'quick' || reduced;
}
