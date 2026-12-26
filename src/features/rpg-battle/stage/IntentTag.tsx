import type { JSX } from 'react';
import type { FoeIntent } from '@/kits/rpg-engine';
import { say, T } from '../strings';

const GLYPH: Record<FoeIntent['tell'], JSX.Element> = {
  light: <path d="M4 12c3-5 7-6 9-8" />,
  heavy: <><path d="M3 11c2-4 5-6 7-7" /><path d="M6 14c3-4 6-6 8-7" /></>,
  windup: <path d="M8 8c1-1 2.6 0 2.4 1.6-.3 2-3 2.6-4.6 1.2C3.8 9 4.6 5 8 4.200c3.600-.7 6 2 5.800 5.200" />,
  support: <><path d="M3.500 6h8v3.500a3.500 3.500 0 0 1-3.500 3.500h-1a3.500 3.500 0 0 1-3.500-3.500z" /><path d="M11.500 7.200c2.400-.4 2.400 3.200 0 3.200" /></>,
  trick: <><path d="M5.500 6c0-3 5.500-3 5.500 0 0 2-2.700 2-2.700 4" /><path d="M8.300 13.200v.1" /></>,
  none: <path d="M4 9v.1M8 9v.1M12 9v.1" />,
};

/** One paper tag: what it is about to do, to whom. Dashed when that may still change. */
export function IntentTag({ intent, target, tight }: { intent: FoeIntent; target: string; tight?: boolean }): JSX.Element {
  const word = intent.tell === 'windup' ? say(T.windingUp) : intent.name;
  return (
    <span className="rpgb-tag" data-tell={intent.tell} data-firm={intent.firm || undefined} data-tight={tight || undefined}>
      <svg width="12" height="12" className="flex-none" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">{GLYPH[intent.tell]}</svg>
      <span className="max-w-full truncate">{word}</span>
      {target && <span className="flex-none">→ {target}</span>}
      {!intent.firm && <span className="flex-none font-semibold">{say(T.likely)}</span>}
    </span>
  );
}
