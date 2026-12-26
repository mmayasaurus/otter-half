// The level-up sheet (spec 4.7): two otters, a ring that closes, a line, what came in, what opened.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Button, Sheet } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { useChannel, usePartner, usePresence } from '@/core/sdk';
import { bandFor } from '../curve';
import { t } from '../strings';
import { MODULE_ID } from '../store';
import type { UnlockDef } from '../types';
import { bandLine, ceremonyLine, ceremonyTitle } from './ceremonyText';
import { RingArt } from './BondRing';
import { MemberOtter } from './people';
import { UnlockRows } from './UnlockRows';
import { juice } from './juice';
import { useMeOrNull } from './who';
import './economy.css';

const TAP_AWAY_MS = 1200;
const MAX_UNLOCKS = 4;
const RING = 124;

type Msg = { t: 'cer'; level: number } | { t: 'ripple' };

export interface CeremonyProps {
  from: number;
  to: number;
  shells: number;
  pearls: number;
  unlocks: readonly UnlockDef[];
  onDone: () => void;
}

const BITS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2 + (i % 3) * 0.2;
  const far = 78 + ((i * 37) % 60);
  return { leaf: i % 2 === 0, x: Math.cos(angle) * far, y: Math.sin(angle) * far * 0.8, r: ((i * 53) % 200) - 100, d: 820 + (i % 6) * 40, size: 9 + (i % 4) * 2 };
});

function Bits(): ReactElement {
  return (
    <span aria-hidden="true">
      {BITS.map((bit, i) => (
        <span key={i} className="eco-bit" style={{ ['--x' as string]: `${bit.x}px`, ['--y' as string]: `${bit.y}px`, ['--r' as string]: `${bit.r}deg`, ['--d' as string]: `${bit.d}ms` }}>
          <svg width={bit.size * 1.6} height={bit.size * 1.6} viewBox="0 0 16 16" fill="none">
            {bit.leaf
              ? <path d="M2 14C2 6 7 2 14 2c0 8-4 12-12 12Zm0 0c3-4 5-6 8-8" fill="var(--oh-adventure)" stroke="var(--oh-surface)" strokeWidth="0.800" />
              : <circle cx="8" cy="8" r="6" fill="var(--oh-cove-soft)" stroke="var(--oh-cove)" strokeWidth="1.500" />}
          </svg>
        </span>
      ))}
    </span>
  );
}

function Numeral({ from, to, still }: { from: number; to: number; still: boolean }): ReactElement {
  return (
    <span className="absolute inset-0 flex items-center justify-center font-display text-[2.900rem] font-bold leading-none text-ink" aria-hidden="true">
      {still ? to : <span className="eco-roll"><span><b>{from}</b><b>{to}</b></span></span>}
    </span>
  );
}

function ClosingRing({ from, to, still }: { from: number; to: number; still: boolean }): ReactElement {
  const width = 13;
  const r = (RING - width) / 2;
  const length = 2 * Math.PI * r;
  if (still) {
    return (
      <span className="relative" style={{ width: RING, height: RING }}>
        <RingArt size={RING} value={1} />
        <Numeral from={from} to={to} still />
      </span>
    );
  }
  return (
    <span className="relative" style={{ width: RING, height: RING }}>
      <svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`} fill="none" aria-hidden="true">
        <circle cx={RING / 2} cy={RING / 2} r={r} stroke="var(--oh-surface-2)" strokeWidth={width} />
        <circle
          className="eco-close" cx={RING / 2} cy={RING / 2} r={r} stroke="var(--oh-accent)" strokeWidth={width} strokeLinecap="round"
          strokeDasharray={length} transform={`rotate(-90 ${RING / 2} ${RING / 2})`} style={{ ['--len' as string]: length * 0.6 }}
        />
        <circle className="eco-flash" cx={RING / 2} cy={RING / 2} r={r} stroke="var(--oh-shell-soft)" strokeWidth={width + 5} opacity="0" />
      </svg>
      <Numeral from={from} to={to} still={false} />
    </span>
  );
}

export function Ceremony({ from, to, shells, pearls, unlocks, onDone }: CeremonyProps): ReactElement {
  const me = useMeOrNull();
  const partner = usePartner();
  const { online } = usePresence();
  const still = useReducedMotion();
  const lovely = useRef<HTMLButtonElement>(null);
  const [mayTapAway, setMayTapAway] = useState(false);
  const [both, setBoth] = useState(false);
  const [ripples, setRipples] = useState<number[]>([]);
  const answered = useRef(false);

  const send = useChannel<Msg>(MODULE_ID, (msg) => {
    if (msg.t === 'cer') {
      setBoth(true);
      if (!answered.current) {
        answered.current = true;
        send({ t: 'cer', level: to });
      }
    } else if (msg.t === 'ripple') {
      setBoth(true);
      juice.ripple();
      if (!still) setRipples((list) => [...list.slice(-4), Date.now() + Math.random()]);
    }
  });
  useEffect(() => {
    if (online) send({ t: 'cer', level: to });
    else setBoth(false);
  }, [online, send, to]);
  useEffect(() => {
    juice.levelUp();
    const timer = setTimeout(() => setMayTapAway(true), TAP_AWAY_MS);
    return () => clearTimeout(timer);
  }, []);
  const ripple = useCallback(() => {
    if (!both) return;
    juice.ripple();
    send({ t: 'ripple' });
  }, [both, send]);

  const band = bandLine(from, to);
  return (
    <Sheet
      open onClose={onDone} dismissible={mayTapAway} initialFocus={lovely} tone="pearl" label={t('ceremony.aria', { n: to })}
      footer={<Button ref={lovely} block size="lg" onClick={onDone}>{t('ceremony.btn.done')}</Button>}
    >
      <div className="flex flex-col items-center gap-3 pb-1 text-center" onPointerDown={ripple}>
        <div className="eco-stage">
          <span className={still ? undefined : 'eco-spin'}><MemberOtter member={me} size={84} mood="excited" /></span>
          <ClosingRing from={Math.max(1, to - 1)} to={to} still={still} />
          {partner && (
            <span className="relative flex items-center justify-center">
              {ripples.map((id) => <span key={id} className="eco-ripple" onAnimationEnd={() => setRipples((list) => list.filter((x) => x !== id))} />)}
              <span className={still ? undefined : 'eco-spin'}><MemberOtter member={partner} size={84} mood="excited" /></span>
            </span>
          )}
          {!still && <Bits />}
        </div>
        <div>
          <h2 className="font-display text-3xl font-bold text-ink">{ceremonyTitle(from, to)}</h2>
          <p className="font-bold text-pearl">{bandFor(to)}</p>
        </div>
        {both && <p className="eco-together rounded-pill bg-cove-soft px-3 py-1 text-sm font-bold text-cove">{t('ceremony.live')}</p>}
        <p className="max-w-[30ch] text-balance text-lg leading-snug text-ink">{ceremonyLine(from, to)}</p>
        {band && <p className="max-w-[32ch] text-balance text-ink-2">{band}</p>}
        <p className="nums text-balance rounded-control bg-surface-2 px-4 py-2 font-bold text-ink">
          {partner ? t('ceremony.rewards.both', { pearls, shells }) : t('ceremony.rewards.one', { shells })}
        </p>
        {unlocks.length > 0 && (
          <div className="mt-2 w-full border-t border-line pt-4">
            <h3 className="mb-3 text-left font-display text-xl font-semibold text-ink">{t('ceremony.new.title')}</h3>
            <UnlockRows items={unlocks} max={MAX_UNLOCKS} onLeave={onDone} />
          </div>
        )}
      </div>
    </Sheet>
  );
}
