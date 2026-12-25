// Little visitors over the ring: the partner's fish, the partner's otter peeking in, and King Tide itself.
import { useEffect, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import { OtterAvatar } from '@/core/ui';
import { useOwnerStyle } from '@/kits/word-play-kit';
import type { MemberId } from '../types';
import type { People } from '../hooks/usePeople';

/** Darts across once per find, in the finder's colour. Remount it (key) for each one. */
export function PartnerFish({ by, flip }: { by: MemberId; flip: boolean }) {
  const { color } = useOwnerStyle()(by);
  const still = useReducedMotion();
  if (still) return null;
  return (
    <span className="wan-fish" data-flip={flip ? 'true' : undefined} style={{ color }} aria-hidden="true">
      <svg viewBox="0 0 48 26" width="48" height="26">
        <path d="M30 3C18 3 11 9 7 13 11 17 18 23 30 23 39 23 45 18 47 13 45 8 39 3 30 3Z" fill="currentColor" />
        <path d="M10 13 1 4C2 10 2 16 1 22Z" fill="currentColor" />
        <circle cx="38" cy="11" r="2.1" fill="var(--oh-surface)" />
      </svg>
    </span>
  );
}

/** The partner is on this ring right now. */
export function PeekingOtter({ people, label }: { people: People; label: string }) {
  if (!people.partner) return null;
  return (
    <span className="wan-peek" role="img" aria-label={label}>
      <OtterAvatar look={people.partner.otter} size={52} mood="happy" />
    </span>
  );
}

const TIDE_MS = 4200;
/** Water over the whole ring, two otters holding paws. Plays once, then drains. */
export function KingTide({ people, name, line }: { people: People; name: string; line: string }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGone(true), TIDE_MS);
    return () => clearTimeout(timer);
  }, []);
  if (gone) return null;
  return (
    <div className="wan-king" role="status" onClick={() => setGone(true)}>
      <span className="wan-king-water" aria-hidden="true" />
      <span className="wan-king-otters" aria-hidden="true">
        <OtterAvatar look={people.me.otter} size={84} mood="excited" />
        {people.partner && <OtterAvatar look={people.partner.otter} size={84} mood="excited" />}
      </span>
      <strong className="font-display text-2xl text-ink">{name}</strong>
      <span className="text-ink-2">{line}</span>
    </div>
  );
}
