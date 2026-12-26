// Small original line drawings: what kind of game it is, and the crest on the passport.
import type { CatalogEntry } from '@/kits/table-core-kit';
import { FAMILY_LABEL } from '../logic/shelf';

export function FamilyGlyph({ family, size = 20 }: { family: CatalogEntry['family']; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <title>{FAMILY_LABEL[family]}</title>
      {family === 'board' && <path d="M4 4.6 19.6 4 20 19.7 4.4 20ZM12 4.3l.2 15.4M4.2 12.3l15.6-.4" />}
      {family === 'hands' && <path d="m9 7.4 8.7 2.3-2.7 10.4-8.8-2.4ZM10.6 7.7l.6-3.6 8.6 1.6-1.6 8" />}
      {family === 'dice' && (
        <>
          <path d="m5 6.4 12.6-1.9 1.9 12.7L6.9 19Z" />
          <path d="M9.3 9.2h.1M15 13.9h.1M12.2 11.6h.1" strokeWidth="2.8" />
        </>
      )}
    </svg>
  );
}

export function PawCrest({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" fill="currentColor">
      <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="1 3.4" strokeLinecap="round" />
      <path d="M20 20.4c4.6 0 8 3.6 8 6.9 0 2.8-2.4 3.7-4.2 3.2-2.5-.7-5.1-.7-7.6 0-1.8.5-4.2-.4-4.2-3.2 0-3.3 3.4-6.9 8-6.9Z" />
      <ellipse cx="11" cy="18.4" rx="2.6" ry="3.5" transform="rotate(-28 11 18.4)" />
      <ellipse cx="16.8" cy="13.2" rx="2.7" ry="3.8" transform="rotate(-8 16.8 13.2)" />
      <ellipse cx="23.2" cy="13.2" rx="2.7" ry="3.8" transform="rotate(8 23.2 13.2)" />
      <ellipse cx="29" cy="18.4" rx="2.6" ry="3.5" transform="rotate(28 29 18.4)" />
    </svg>
  );
}
