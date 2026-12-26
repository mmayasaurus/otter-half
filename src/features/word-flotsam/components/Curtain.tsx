// Before the letters turn over: seven pieces lying face down at the waterline, and everything worth knowing first.
import type { ReactNode } from 'react';
import { Button } from '@/core/ui';
import { LetterTile } from '@/kits/word-play-kit';
import { PLAY } from '../data/copy';
import { Waterline } from './art';

export interface CurtainProps {
  title: string;
  /** One line each. */
  lines: readonly ReactNode[];
  note?: string;
  startLabel?: string;
  clockLine?: string;
  onStart(): void;
  children?: ReactNode;
}

export function FaceDown({ count = 7 }: { count?: number }) {
  return (
    <div className="relative" aria-hidden="true">
      <div className="relative z-10 mx-auto grid max-w-sm gap-1.5 px-1" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {Array.from({ length: count }, (_, i) => <span key={i} className="flotsam-bob" style={{ animationDelay: `${-i * 0.37}s` }}><LetterTile letter="" size="fill" index={i} /></span>)}
      </div>
      <Waterline className="-mx-4 -mt-3 w-[calc(100%+2rem)]!" />
    </div>
  );
}

export function Curtain({ title, lines, note, startLabel = 'Start', clockLine = PLAY.noPause, onStart, children }: CurtainProps) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-5" data-testid="curtain">
      <div className="my-auto flex flex-col gap-5">
        <div className="text-center">
          <h2 className="font-display text-2xl leading-tight font-bold text-balance">{title}</h2>
          {lines.map((line, i) => <p key={i} className="mt-1 text-ink-2 text-balance">{line}</p>)}
        </div>
        <FaceDown />
        {children}
        {note && <p className="rounded-card bg-surface-2 p-3 text-center text-sm">{note}</p>}
      </div>
      <div>
        <Button block size="lg" onClick={onStart}>{startLabel}</Button>
        <p className="mt-2 text-center text-sm text-ink-2">{clockLine}</p>
      </div>
    </div>
  );
}
