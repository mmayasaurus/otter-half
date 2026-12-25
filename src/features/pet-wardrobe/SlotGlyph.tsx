// One small line drawing per slot, in the weight of the app's icons.
import type { ReactNode } from 'react';
import type { WearSlot } from '@/kits/pet-otter-kit';

const PATHS: Record<WearSlot, string> = {
  head: 'M3 17 Q12 20.5 21 17 M6 16.6 Q5.4 6 12 5.6 Q18.6 6 18 16.6 M7 12.6 Q12 14.6 17 12.6',
  face: 'M3 12 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M13 12 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M11 11.4 Q12 10.4 13 11.4',
  neck: 'M4 8 Q12 13.5 20 8 Q21 12 17 13.6 Q12 15.6 7 13.6 Q3 12 4 8Z M14 14.6 L16.4 21 M10.6 14.8 L11.4 20',
  body: 'M8 4 L3.6 8 L6 11.4 L7.4 10.4 V20 H16.6 V10.4 L18 11.4 L20.4 8 L16 4 Q12 7.4 8 4Z',
  paws: 'M7.4 15.4 Q8.4 11.4 12 11.4 Q15.6 11.4 16.6 15.4 Q17.2 19.4 12 18.6 Q6.8 19.4 7.4 15.4Z M5 11.6 v0.2 M9 7.4 v0.4 M15 7.4 v0.4 M19 11.6 v0.2',
  back: 'M6.4 9.6 Q6.4 5.4 12 5.4 Q17.6 5.4 17.6 9.6 V20 H6.4Z M9 5.8 Q9 3 12 3 Q15 3 15 5.8 M6.4 13 H17.6 M12 13 V15.4',
  tail: 'M4 5 Q5 17 14.6 18.4 Q20.6 19 20.4 15.6 Q20 12.6 15.6 12.8 Q10.4 12.6 9.6 5 M12 17.6 Q12.6 15 14 12.8',
  held: 'M12 3 V5 M8 8 Q8 5 12 5 Q16 5 16 8 L17 16 H7Z M6.4 19 H17.6 M12 9 Q14.4 11.6 12 13.4 Q9.6 11.6 12 9Z',
};

export function SlotGlyph({ slot, size = 22 }: { slot: WearSlot; size?: number }): ReactNode {
  const dots = slot === 'paws';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={dots ? 2.6 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[slot]} />
    </svg>
  );
}

/** Two linked rings: this piece has a match on the other otter. */
export function RingsGlyph({ size = 18 }: { size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden="true" focusable="false">
      <circle cx={8.6} cy={12} r={5.4} /><circle cx={15.4} cy={12} r={5.4} />
    </svg>
  );
}

/** A small heart-shaped shell: a gift. */
export function GiftGlyph({ size = 18 }: { size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 20 C1 12.6 4.6 4 9 4.8 Q11.4 5.2 12 7.6 Q12.6 5.2 15 4.8 C19.4 4 23 12.6 12 20Z M12 20 V8 M12 20 L6.6 9.6 M12 20 L17.4 9.6" />
    </svg>
  );
}
