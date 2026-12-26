// The Raft Up pad: hold a paw for a few seconds. Works alone; a second paw appears when the other one is there.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, cx, toast } from '@/core/ui';
import { OtterPair, playOtterCall } from '@/kits/pet-otter-kit';
import { COVE } from '../constants';
import { RAFT, fill } from '../content/copy';
import { pressPaw, raftUp, sendPaw, usePartnerPaw, useRaftUp } from '../raft';
import { useCoveSettings } from '../settings';
import type { PawHoldProps, RaftState } from '../types';
import { explain, useNames } from './parts';
import './cove.css';

const TOES = [-52, -27, 0, 27, 52];
/** A webbed otter paw, toes up. `spread` 0..1 fans the toes out. */
export function Paw({ fur, pad, spread = 0 }: { fur: string; pad: string; spread?: number }): ReactNode {
  const fan = 0.78 + spread * 0.3;
  const line = { stroke: '#2B2320', strokeWidth: 2.2, strokeLinejoin: 'round' as const };
  return (
    <g>
      <path d="M-27-6C-34-24-20-34 0-35 20-34 34-24 27-6 25 16 16 30 0 30S-25 16-27-6Z" fill={fur} {...line} />
      {TOES.map((a) => (
        <g key={a} transform={`rotate(${a * fan})`} className="ck-toe" style={{ transformBox: 'view-box', transformOrigin: '0 0' }}>
          <ellipse cx={0} cy={-37} rx={8.2} ry={11} fill={fur} {...line} />
          <ellipse cx={0} cy={-38.5} rx={4} ry={5.6} fill={pad} />
        </g>
      ))}
      <path d="M-23-8C-26-20-14-27 0-27S26-20 23-8Z" fill={fur} />
      <path d="M-14 4C-15-9-7-14 0-14S15-9 14 4C12 14 6 18 0 18S-12 14-14 4Z" fill={pad} />
    </g>
  );
}

export interface PawPadViewProps {
  size: number;
  /** 0..1 */
  progress: number;
  both?: boolean;
  /** draw the second paw */
  second?: boolean;
  mine: { fur: string; pad: string };
  theirs: { fur: string; pad: string };
}
export function PawPadArt({ size, progress, both = false, second = false, mine, theirs }: PawPadViewProps): ReactNode {
  const r = 60;
  const round = 2 * Math.PI * r;
  return (
    <svg className={cx('ck-fig', both && 'ck-pulse')} width={size} height={size} viewBox="-66 -66 132 132" aria-hidden="true" focusable="false">
      <circle r={57} fill="var(--oh-cove-soft)" />
      <path d="M-44 26q11-7 22 0t22 0 22 0 22 0" fill="none" stroke="var(--oh-cove)" strokeWidth={2.4} strokeLinecap="round" opacity={0.35} />
      <circle r={r} fill="none" stroke="var(--oh-line-strong)" strokeOpacity={0.45} strokeWidth={6} />
      <circle r={r} fill="none" stroke={both ? 'var(--oh-together)' : 'var(--oh-cove)'} strokeWidth={7} strokeLinecap="round" transform="rotate(-90)"
        strokeDasharray={`${round * progress} ${round}`} opacity={progress > 0.005 ? 1 : 0} style={{ transformBox: 'view-box', transformOrigin: '0 0' }} />
      <g transform={`translate(${second ? -10 : 0} 7) scale(${1 - progress * 0.05})`}><Paw {...mine} spread={progress} /></g>
      {second && <g className="ck-pawin"><g transform="translate(17 5) rotate(24) scale(.86)"><Paw {...theirs} spread={progress} /></g></g>}
    </svg>
  );
}

/** What the evening looks like once I have held. */
export function RaftResult({ state, pearl, width }: { state: RaftState; pearl: boolean; width: number }): ReactNode {
  const rafted = state === 'rafted';
  return (
    <div className="flex w-full flex-col items-center text-center">
      {/* The kelp line runs out of the picture, so the picture ends before the words do. */}
      <div className="mb-1.5 overflow-hidden"><OtterPair scene={rafted ? 'raft-up' : 'kelp-solo'} size={width} /></div>
      <p className="font-display text-lg text-ink">{rafted ? RAFT.rafted : state === 'anchored' ? RAFT.anchored : RAFT.kelpSolo}</p>
      {rafted && pearl && <p className="text-sm font-bold text-pearl">{RAFT.pearl}</p>}
    </div>
  );
}

const FALLBACK = { fur: '#7A6A45', pad: '#D9C9A0' };

export function PawHold({ holdMs = COVE.holdMs, onComplete, size = COVE.pawPadSize, disabled = false }: PawHoldProps): ReactNode {
  const raft = useRaftUp();
  const [settings] = useCoveSettings();
  const { me, partner, partnerName } = useNames();
  const waiting = usePartnerPaw();
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'holding' | 'saving'>('idle');
  const [hint, setHint] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [pearl, setPearl] = useState(false);
  const run = useRef<{ stop(): void } | null>(null);
  const drain = useRef(0);

  const finish = useCallback(async () => {
    setPhase('saving');
    // raftUp looks at both paws in its first moment, so mine stays down until it has.
    const saving = raftUp();
    sendPaw('done');
    try {
      const res = await saving;
      setPearl(res.pearl);
      sfx.play('success');
      haptics.success();
      if (me && !settings.quietCalls) playOtterCall('purr', { memberId: me.id });
      onComplete(res);
    } catch (error) {
      toast(explain(error));
    } finally {
      pressPaw(false);
      setProgress(0);
      setPhase('idle');
      setAsking(false);
    }
  }, [me, onComplete, settings.quietCalls]);

  const start = useCallback(() => {
    if (run.current || disabled || phase === 'saving') return;
    cancelAnimationFrame(drain.current);
    setHint(null);
    setPhase('holding');
    const from = performance.now();
    pressPaw(true);
    sendPaw('hold');
    haptics.light();
    const beat = setInterval(() => sendPaw('hold'), COVE.pawBeatMs);
    let seconds = 0;
    let frame = 0;
    const step = (): void => {
      const gone = performance.now() - from;
      setProgress(Math.min(1, gone / holdMs));
      if (Math.floor(gone / 1000) > seconds && gone < holdMs) { seconds++; haptics.light(); }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const clear = (): void => { clearInterval(beat); clearTimeout(end); cancelAnimationFrame(frame); run.current = null; };
    const end = setTimeout(() => { clear(); setProgress(1); void finish(); }, holdMs);
    run.current = { stop: clear };
  }, [disabled, finish, holdMs, phase]);

  const lift = useCallback(() => {
    if (!run.current) return;
    run.current.stop();
    pressPaw(false);
    sendPaw('release');
    setPhase('idle');
    setHint(RAFT.early);
    const from = performance.now();
    setProgress((p) => {
      const step = (): void => {
        const rest = p * (1 - (performance.now() - from) / COVE.pawDrainMs);
        setProgress(Math.max(0, rest));
        if (rest > 0) drain.current = requestAnimationFrame(step);
      };
      drain.current = requestAnimationFrame(step);
      return p;
    });
  }, []);

  useEffect(() => () => {
    if (run.current) { run.current.stop(); pressPaw(false); sendPaw('release'); }
    cancelAnimationFrame(drain.current);
  }, []);
  // Both phones breathe together while both hold.
  useEffect(() => {
    if (!raft.bothHoldingNow) return;
    haptics.light();
    const pulse = setInterval(() => haptics.light(), COVE.pawPulseMs);
    return () => clearInterval(pulse);
  }, [raft.bothHoldingNow]);

  if (raft.mine && phase !== 'saving') return <RaftResult state={raft.state} pearl={pearl} width={Math.max(240, size * 2)} />;

  const tap = settings.tapToHold;
  const down = (e: PointerEvent<HTMLButtonElement>): void => {
    if (tap || e.button !== 0) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone: the lift event follows */ }
    start();
  };
  const isPress = (e: KeyboardEvent): boolean => e.key === ' ' || e.key === 'Enter';
  const second = raft.bothHoldingNow || waiting;
  const line = raft.bothHoldingNow ? fill(RAFT.bothHolding, { partner: partnerName }) : phase !== 'idle' ? RAFT.progress : hint ?? (waiting ? RAFT.partnerWaiting : tap ? RAFT.tapHint : RAFT.padHint);
  const colors = (m: typeof me): typeof FALLBACK => (m ? { fur: m.otter.fur, pad: m.otter.belly } : FALLBACK);
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <button type="button" disabled={disabled || phase === 'saving'} aria-label={RAFT.pad} className="ck-pad rounded-full" style={{ width: size, height: size }}
        onPointerDown={down} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift} onContextMenu={(e) => e.preventDefault()} onBlur={lift}
        onClick={() => { if (tap) setAsking(true); }}
        onKeyDown={(e) => { if (!tap && isPress(e)) { e.preventDefault(); if (!e.repeat) start(); } }} onKeyUp={(e) => { if (!tap && isPress(e)) { e.preventDefault(); lift(); } }}>
        <PawPadArt size={size} progress={asking ? 1 : progress} both={raft.bothHoldingNow} second={second} mine={colors(me)} theirs={colors(partner)} />
      </button>
      <div role="progressbar" aria-label={RAFT.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 4) * 25} className="sr-only" />
      <p className="font-display text-lg text-ink">{RAFT.pad}</p>
      <p role="status" className="min-h-5 text-sm text-ink-2">{line}</p>
      {asking && <Button loading={phase === 'saving'} onClick={() => void finish()}>{RAFT.confirm}</Button>}
    </div>
  );
}
