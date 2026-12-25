// The thumb that keeps the time of an echo: held while breathing in, or tapped at each turn. Works from a keyboard.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { now } from '@/core/sdk';
import { cx } from '@/core/ui';
import { BREATH_COPY } from '../content/breath';
import './rituals.css';

export interface ThumbPadProps {
  mode: 'hold' | 'tap';
  onIn(at: number): void;
  onOut(at: number): void;
  disabled?: boolean;
  label?: string;
}
const isPress = (e: KeyboardEvent): boolean => e.key === ' ' || e.key === 'Enter';

export function ThumbPad({ mode, onIn, onOut, disabled = false, label }: ThumbPadProps): ReactNode {
  const [breathingIn, setBreathingIn] = useState(false);
  const isIn = useRef(false);
  const finger = useRef<number | 'key' | null>(null);

  const turn = useCallback((next: boolean) => {
    if (isIn.current === next) return;
    isIn.current = next;
    setBreathingIn(next);
    (next ? onIn : onOut)(now());
  }, [onIn, onOut]);
  const press = (who: number | 'key'): void => {
    if (disabled || finger.current !== null) return;
    finger.current = who;
    turn(mode === 'hold' ? true : !isIn.current);
  };
  const lift = (who: number | 'key' | 'any'): void => {
    if (finger.current === null || (who !== 'any' && finger.current !== who)) return;
    finger.current = null;
    if (mode === 'hold') turn(false);
  };
  // A phone that is put away mid-hold lets go.
  useEffect(() => {
    if (disabled) { finger.current = null; isIn.current = false; setBreathingIn(false); }
  }, [disabled]);

  const name = label ?? (mode === 'hold' ? (breathingIn ? BREATH_COPY.padHoldOn : BREATH_COPY.padHoldIdle) : breathingIn ? BREATH_COPY.padTapOut : BREATH_COPY.padTapIn);
  return (
    <button type="button" data-pad data-in={breathingIn || undefined} aria-label={name} disabled={disabled} className={cx('rt-pad', breathingIn && 'rt-pad--in')}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0) return;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger is already gone: its lift follows */ }
        press(e.pointerId);
      }}
      onPointerUp={(e) => lift(e.pointerId)} onPointerCancel={(e) => lift(e.pointerId)} onLostPointerCapture={(e) => lift(e.pointerId)}
      onKeyDown={(e) => { if (isPress(e)) { e.preventDefault(); if (!e.repeat) press('key'); } }}
      onKeyUp={(e) => { if (isPress(e)) { e.preventDefault(); lift('key'); } }}
      onBlur={() => lift('any')} onContextMenu={(e) => e.preventDefault()}>
      <svg viewBox="0 0 112 112" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.5">
          <path d="M34 60a22 22 0 0 1 44 0v8M41 62a15 15 0 0 1 30 0v12M48 64a8 8 0 0 1 16 0v14M56 65v16" />
        </g>
      </svg>
      <span className="rt-pad__word">{breathingIn ? BREATH_COPY.padIn : BREATH_COPY.padOut}</span>
    </button>
  );
}
