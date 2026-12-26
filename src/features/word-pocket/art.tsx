// The Pocket's drawings, all in code: stars, the otter with its pouch, and the pictures of the how-to sheet.
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import type { OtterLook } from '@/core/sdk';
import { OtterAvatar } from '@/core/ui';
import type { OtterMood } from '@/core/ui';
import { LetterTile } from '@/kits/word-play-kit';

const STAR = 'M12 2.6 L14.9 8.7 L21.6 9.5 L16.6 14.1 L18 20.7 L12 17.4 L6 20.7 L7.4 14.1 L2.4 9.5 L9.1 8.7 Z';

/** Outline: not mine. Filled: mine. Two overlapping: both of you. */
export function StarMark({ mine, theirs }: { mine: boolean; theirs: boolean }) {
  if (mine && theirs) {
    return (
      <svg viewBox="0 0 34 27" className="wpo-twin" aria-hidden="true" strokeLinejoin="round">
        <path d={STAR} transform="translate(11 -1.5)" className="fill-accent stroke-surface" strokeWidth="1.8" />
        <path d={STAR} transform="translate(-1 5)" className="fill-shell stroke-surface" strokeWidth="1.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" strokeLinejoin="round">
      <path d={STAR} fill={mine ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

/** An otter that turns its pouch inside out. `loop`: it pulls, shrugs and blinks until it scrolls out of sight. */
export function PocketOtter({ look, mood = 'calm', loop = false }: { look: OtterLook; mood?: OtterMood; loop?: boolean }) {
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    if (!loop || still || !box.current || typeof IntersectionObserver === 'undefined') return;
    const watcher = new IntersectionObserver((entries) => setSeen(entries.at(-1)?.isIntersecting ?? true));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [loop, still]);
  return (
    <div ref={box} className="wpo-otter" data-loop={loop && !still} data-paused={!seen} aria-hidden="true">
      <div className="wpo-otter__head"><OtterAvatar look={look} size={112} mood={mood} /></div>
      <svg viewBox="0 0 168 104" className="wpo-otter__body">
        <path d="M40 100 C30 58 44 14 84 12 C124 14 138 58 128 100 Z" fill={look.fur} />
        <path d="M56 100 C50 62 60 30 84 28 C108 30 118 62 112 100 Z" fill={look.belly} />
        <g className="wpo-otter__pouch">
          <path d="M60 64 C66 60 102 60 108 64 C110 80 104 96 98 98 C94 92 88 100 84 96 C79 101 74 92 70 98 C62 95 58 80 60 64 Z" className="fill-accent-soft stroke-accent" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M70 72 C76 75 92 75 98 72 M73 83 C79 86 89 86 95 83" fill="none" className="stroke-accent" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 5" />
        </g>
        <path d="M58 63 C72 58 96 58 110 63" fill="none" className="stroke-accent" strokeWidth="4" strokeLinecap="round" />
        <path d="M42 48 C36 62 44 72 60 68" fill="none" stroke={look.fur} strokeWidth="17" strokeLinecap="round" />
        <path d="M126 48 C132 62 124 72 108 68" fill="none" stroke={look.fur} strokeWidth="17" strokeLinecap="round" />
        <path d="M54 65 v6 M59 64 v7 M114 65 v6 M109 64 v7" className="stroke-ink" strokeWidth="1.8" strokeLinecap="round" opacity="0.35" />
      </svg>
    </div>
  );
}

function Tiles({ word }: { word: string }) {
  return (
    <span className="flex gap-1">
      {[...word].map((letter, i) => <LetterTile key={i} letter={letter} size="sm" index={i} />)}
    </span>
  );
}

/** One picture for each step of the how-to sheet. */
export const HOW_TO_ART: readonly React.ReactNode[] = [
  <Tiles key="0" word="sposh" />,
  <span key="1" className="block font-display text-lg leading-snug text-ink-2 italic">“The sigh of a wet jumper hitting the bathroom floor.”</span>,
  <svg key="2" viewBox="0 0 150 46" className="h-12" aria-hidden="true">
    <rect x="14" y="16" width="118" height="26" rx="10" className="fill-surface-2 stroke-line-strong" strokeWidth="1.5" />
    <rect x="4" y="4" width="118" height="26" rx="10" className="fill-surface stroke-primary" strokeWidth="2" />
    <path d="M16 14 H94 M16 21 H72" className="stroke-ink-3" strokeWidth="2.4" strokeLinecap="round" />
  </svg>,
  <Tiles key="3" word="yeet" />,
];
