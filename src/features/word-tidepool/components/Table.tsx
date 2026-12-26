// The table every way of playing shares: the letters, the net of found words, and the two or three buttons below.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import { celebrate, floatText, haptics, pulse, sfx, useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { useMe } from '@/core/sdk';
import { Button, cx } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { FoundWordList, TraceGrid, WordToastHost, wordFx, type FoundItem, type TraceHighlight, type TraceOutcome } from '@/kits/word-play-kit';
import { SETTING } from '../config';
import { praise } from '../data/copy';
import { solveBoard } from '../logic/boards';
import { rotateCells, rotateIndex, unrotateIndex } from '../logic/trace';
import type { BoardPayload } from '../logic/types';

declare global {
  interface Window {
    /** DEV builds only, for e2e.play.mjs: common words of the board on screen, with their cells. */
    __tidepool?: { words(n: number): { word: string; path: number[] }[] };
  }
}

export function useDevWords(dict: Dictionary | null, board: BoardPayload | null): void {
  useEffect(() => {
    if (!import.meta.env.DEV || !dict || !board) return;
    window.__tidepool = {
      words: (n) => {
        const { common, paths } = solveBoard(dict, board);
        return common.slice(0, n).map((word) => ({ word, path: [...(paths.get(word) ?? [])] }));
      },
    };
    return () => {
      delete window.__tidepool;
    };
  }, [dict, board]);
}

export interface Caught {
  word: string;
  points: number;
}

/** Already in the net: its chip answers. */
export interface Repeat {
  repeat: string;
}

export interface TableProps {
  board: BoardPayload;
  hud: ReactNode;
  /** Between the head-up display and the net. */
  extra?: ReactNode;
  items: FoundItem[];
  emptyText: string;
  /** Judges a trace (original cell numbers) and says what became of it. */
  onTrace(path: number[]): 'bad' | Repeat | Caught | void;
  /** Sum shown to me, for the spoken line. */
  total: number;
  turns: number;
  onSwirl(): void;
  highlights?: TraceHighlight[];
  dimmed?: number[];
  locked?: boolean;
  concealed?: boolean;
  /** Seconds are running out: the water comes up. */
  tide?: boolean;
  /** Over the grid: the curtain, the count-in. */
  cover?: ReactNode;
  buttons: ReactNode;
}

export function Table({ board, hud, extra, items, emptyText, onTrace, total, turns, onSwirl, highlights, dimmed, locked, concealed, tide, cover, buttons }: TableProps) {
  const me = useMe();
  const still = useReducedMotion();
  const [showPreview] = useMySetting(SETTING.showPreview, true);
  const [fresh, setFresh] = useState<string>();
  const [ripple, setRipple] = useState<{ id: number; path: number[] } | null>(null);
  const [said, setSaid] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const { size } = board;
  const cells = useMemo(() => rotateCells(size, board.cells, turns), [size, board.cells, turns]);
  const toView = useCallback((path: readonly number[]) => path.map((i) => rotateIndex(size, i, turns)), [size, turns]);

  const net = useRef<HTMLDivElement>(null);
  const latest = useRef({ onTrace, count: items.length, total });
  useEffect(() => {
    latest.current = { onTrace, count: items.length, total };
  });

  const commit = useCallback((path: number[]): TraceOutcome | void => {
    const out = latest.current.onTrace(path.map((i) => unrotateIndex(size, i, turns)));
    if (!out || typeof out === 'string') return out;
    if ('repeat' in out) {
      const chip = [...(net.current?.querySelectorAll('li') ?? [])].find((li) => li.textContent?.split(/[^a-z]/i).includes(out.repeat));
      if (chip) pulse(chip);
      return 'repeat';
    }
    const { word, points } = out;
    setFresh(word);
    setSaid(`${word}, ${points} ${points === 1 ? 'point' : 'points'}, total ${latest.current.total + points}`);
    wordFx.accept(word.length);
    const cell = box.current?.querySelectorAll('[role="gridcell"]')[path[path.length - 1]];
    if (cell) floatText(`+${points}`, cell as HTMLElement);
    if (!still) setRipple((r) => ({ id: (r?.id ?? 0) + 1, path }));
    if (word.length >= 8 && !still) celebrate('stars', { count: 18, origin: box.current ?? undefined });
    return 'ok';
  }, [size, turns, still]);

  useEffect(() => {
    if (!ripple) return;
    const timer = setTimeout(() => setRipple(null), 650);
    return () => clearTimeout(timer);
  }, [ripple]);

  // Start sits low on a short phone. The clock belongs in sight from the first second.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.closest('main')?.scrollTo({ top: 0 });
  }, [concealed]);

  const line = fresh ? praise(fresh, items.length) : '';
  return (
    <div ref={root} className="mx-auto flex w-full max-w-md flex-col gap-3 [@media(max-height:700px)]:gap-2">
      {hud}
      {extra}
      <div className="h-[5.5rem] overflow-y-auto [@media(max-height:700px)]:h-13 overscroll-contain rounded-card bg-surface-2 px-2.5 py-2" aria-label="Found words" role="region" ref={net} tabIndex={0}>
        <FoundWordList items={items} layout="chips" sort="recent" emptyText={emptyText} freshWord={fresh} max={200} />
      </div>
      <div className="relative">
        <WordToastHost />
        <div ref={box} className="relative mx-auto w-full max-w-[360px]" data-testid="pool-grid">
          <TraceGrid
            size={size} cells={cells} mode="adjacent" minCells={2} onCommit={commit} preview={showPreview}
            highlights={highlights?.map((h) => ({ ...h, path: toView(h.path) }))}
            dimmed={dimmed ? toView(dimmed) : undefined} disabled={locked} concealed={concealed}
            confirmLabel={() => 'Net it'} label={`${board.name}, ${size} by ${size} letters`}
          />
          {ripple && (
            <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square" aria-hidden="true">
              {ripple.path.map((cell, i) => (
                <span
                  key={`${ripple.id}.${cell}`} className="absolute animate-ping rounded-pill border-2 border-cove"
                  style={{ width: `${70 / size}%`, height: `${70 / size}%`, left: `${((cell % size) + 0.15) * (100 / size)}%`, top: `${(Math.floor(cell / size) + 0.15) * (100 / size)}%`, animationDuration: '600ms', animationIterationCount: 1, animationDelay: `${i * 25}ms` }}
                />
              ))}
            </div>
          )}
          {tide && (
            <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square overflow-hidden rounded-card" aria-hidden="true">
              <div className={cx('absolute inset-x-0 bottom-0 bg-cove opacity-25', still ? 'h-3' : 'tidepool-rise h-1/2')} />
            </div>
          )}
          {cover}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>
      {line && items.length > 0 && <p className="-mt-2 text-center text-sm font-bold text-ink-2" aria-hidden="true">{line}</p>}
      <div className="flex gap-2">
        <Button
          variant="secondary" icon={RotateCw} disabled={concealed} aria-label="Swirl the letters a quarter turn"
          onClick={() => {
            sfx.play('slide');
            haptics.tap();
            onSwirl();
          }}
        >
          Swirl
        </Button>
        <div className="flex min-w-0 grow justify-end gap-2">{buttons}</div>
      </div>
    </div>
  );
}
