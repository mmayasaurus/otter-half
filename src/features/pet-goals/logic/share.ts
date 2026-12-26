// The share dial: three steps, mapped onto the kit's item fields.
import type { CareItemMode, ShareLevel } from '@/kits/pet-cove-kit';

export const SHARE_STEPS: readonly ShareLevel[] = ['me', 'sky', 'full'];

/** Forage's own words for the three steps (the kit's dial carries its shorter labels). */
export const SHARE_LABELS: Record<ShareLevel, string> = {
  me: 'Just me',
  sky: 'A shell when I finish',
  full: 'The title when I finish',
};

export function isShareLevel(value: unknown): value is ShareLevel {
  return value === 'me' || value === 'sky' || value === 'full';
}

/** A personal goal is plain `mine` when nobody else sees it, `mine-flagged` as soon as the partner sees anything. */
export function modeForShare(share: ShareLevel): Extract<CareItemMode, 'mine' | 'mine-flagged'> {
  return share === 'me' ? 'mine' : 'mine-flagged';
}

/** The dial step a stored personal item is on. A `mine` item is always "just me", whatever its share field says. */
export function shareOfItem(item: { mode: CareItemMode; share: ShareLevel }): ShareLevel {
  if (item.mode === 'mine') return 'me';
  if (item.mode === 'mine-flagged') return item.share === 'full' ? 'full' : 'sky';
  return 'full';
}

/** True when `to` shows the partner less than `from` did. */
export function isLowering(from: ShareLevel, to: ShareLevel): boolean {
  return SHARE_STEPS.indexOf(to) < SHARE_STEPS.indexOf(from);
}

/**
 * One line, in the second person, saying what the partner sees at a step. It promises only what is true: a shown goal
 * is one document, so its other fields reach the partner's phone too, although no screen draws them there
 * (docs/requests/pet-goals--shown-goal-card.md).
 */
export function partnerSeesLine(share: ShareLevel, partnerName?: string | null): string {
  const who = partnerName?.trim() || 'Your partner';
  switch (share) {
    case 'me':
      return `Only you. On ${partnerName?.trim() ? `${who}'s` : "your partner's"} phone this goal doesn't exist.`;
    case 'sky':
      return `${who} sees a wordless glint on the water when you finish. No title, no icon, no schedule.`;
    case 'full':
      return `${who} sees the title and icon, and a mark when you finish. The app shows nothing else of it, but the whole goal is kept on both phones.`;
  }
}

export const LOWERED_NOTE = 'From now on. What your partner already saw stays seen.';
export const UNPAIRED_NOTE = 'Applies once your partner joins.';
