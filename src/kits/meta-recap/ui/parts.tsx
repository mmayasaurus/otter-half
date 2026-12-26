// Small pieces shared by the recap screens.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BookHeart } from 'lucide-react';
import { haptics, prefersReducedMotion, sfx, useReducedMotion } from '@/core/fx';
import { Button } from '@/core/ui';
import type { DayMark, MemberId, ReactionId } from '../types';
import { REACTIONS } from '../config';
import { useEngine, useStore } from '../hooks';
import { text } from '../strings';
import { ShellGlyph } from './Scenes';

/** One small shell per lit day, in order; no empty places and no figure. Nothing at all in a week without one. */
export function LitShells({ marks }: { marks: readonly DayMark[] }) {
  const lit = marks.filter((m) => m === 'both' || m === 'one');
  if (lit.length === 0) return null;
  const both = lit.filter((m) => m === 'both').length;
  const one = lit.length - both;
  const parts = [both > 0 && text('shells.both', { n: both }), one > 0 && text('shells.one', { n: one })].filter(Boolean).join(' and ');
  return (
    <div role="img" aria-label={text('shells.aria', { parts })} className="flex items-center justify-center gap-1">
      {lit.map((mark, i) => (
        <svg key={i} width="26" height="26" viewBox="-3 -3 30 30" aria-hidden="true">
          {mark === 'both' && <circle cx="12" cy="12" r="13.5" className="fill-pearl-soft stroke-pearl" strokeWidth="2" />}
          <ShellGlyph s={mark === 'both' ? 0.78 : 0.9} x={mark === 'both' ? 2.6 : 1.2} y={mark === 'both' ? 3 : 1.4} />
        </svg>
      ))}
    </div>
  );
}

/** Counts up the last few steps to `n`. Assistive tech reads the finished figure once, from the caller. */
export function useCountUp(n: number, onDone?: () => void): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? n : Math.max(0, n - 12)));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (reduced) {
      setShown(n);
      return;
    }
    const from = Math.max(0, n - 12);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(at) {
      const t = Math.min(1, Math.max(0, (at - start) / 800));
      setShown(Math.round(from + (n - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
      else done.current?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [n, reduced]);
  return shown;
}

/** Five reactions; tapping mine again takes it back. */
export function ReactionRow({ reactions, onReact }: {
  reactions: Readonly<Record<MemberId, ReactionId>>;
  onReact(r: ReactionId | null): Promise<void>;
}) {
  const { store } = useStore();
  const who = store.who();
  const names = store.names();
  const mine = who ? reactions[who.me] : undefined;
  const theirs = Object.entries(reactions).filter(([id]) => id !== who?.me && names[id]);
  return (
    <div className="flex flex-col items-center gap-2">
      <div role="group" aria-label={text('report.react')} className="flex w-full flex-wrap justify-center gap-x-4 gap-y-3">
        {REACTIONS.map(({ id, glyph, label }) => {
          const on = mine === id;
          return (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-pressed={on}
              onClick={(e) => {
                haptics.light();
                sfx.play('pop');
                if (!on && !prefersReducedMotion()) {
                  e.currentTarget.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
                }
                void onReact(on ? null : id);
              }}
              className={`grid size-12 shrink-0 place-items-center rounded-full border-2 text-2xl transition-colors ${
                on ? 'border-primary bg-primary-soft' : 'border-line bg-surface'
              }`}
            >
              <span aria-hidden="true">{glyph}</span>
            </button>
          );
        })}
      </div>
      {theirs.map(([id, r]) => {
        const reaction = REACTIONS.find((x) => x.id === r);
        return reaction ? (
          <p key={id} className="text-sm font-semibold text-ink-2">
            <span aria-hidden="true">{reaction.glyph} </span>
            {text('report.reacted', { name: names[id], reaction: reaction.left })}
          </p>
        ) : null;
      })}
    </div>
  );
}

/** "Keep in the Logbook", then a quiet way to the page once it is there. */
export function KeepRow({ kept, onKeep, onOpen }: { kept: boolean; onKeep(): Promise<void>; onOpen(): void }) {
  const book = useRef<HTMLSpanElement>(null);
  const [wasKept, setWasKept] = useState(kept);
  useEffect(() => {
    if (kept && !wasKept) {
      setWasKept(true);
      if (!prefersReducedMotion()) {
        book.current?.animate(
          [{ translate: '0 26px', scale: 0.4, rotate: '-20deg' }, { translate: '0 -14px', scale: 1.25, rotate: '8deg' }, { translate: '0 0', scale: 1, rotate: '0deg' }],
          { duration: 520, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
        );
      }
    }
  }, [kept, wasKept]);
  if (!kept) {
    return (
      <Button
        block
        size="lg"
        icon={BookHeart}
        onClick={() => {
          sfx.play('success');
          haptics.success();
          void onKeep();
        }}
      >
        {text('btn.keep')}
      </Button>
    );
  }
  return (
    <Button block variant="ghost" size="lg" onClick={onOpen}>
      <span ref={book} className="mr-2 inline-block text-xl" aria-hidden="true">📖</span>
      {text('report.kept')}
    </Button>
  );
}

/** Cards on paper: heading, line, and a scene on top. */
export function useParts() {
  return useEngine().parts;
}

export function QuietNote({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
      {body && <p className="max-w-xs text-ink-2">{body}</p>}
      {action}
    </div>
  );
}
