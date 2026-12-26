// Development only; the app never loads it. Every face of the table below each other, without the shell.
//   ?only=bid,recap   some of them     ?play=b5.4   lifts the cups on that bid over and over     ?h=436   height of a frame
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import type { Seat } from '@/kits/table-core-kit';
import { PAGES } from '../content';
import { Demo } from '../parts/Demo';
import { game } from '../rules';
import type { LiarEvent, LiarState } from '../rules';
import type { Props } from '../View';
import { Bench, match } from './Bench';

const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');

/** Taps through to the face that is wanted. */
type Tap = string;
const SCENES: Record<string, { state: LiarState; me?: Seat; over?: Partial<Props>; mode?: 'solo'; taps?: Tap[] }> = {
  gate: { state: match() },
  open: { state: match(), taps: ['[data-shake]'] },
  reply: { state: match('b1.4 b2.2 b3.5'), me: 1 },
  bid: { state: match('b1.4 b3.5 '), taps: ['[data-shake]', '[data-face="2"]'] },
  armed: { state: match('b1.4 b3.5'), taps: ['[data-shake]', '[data-lift]'] },
  hint: { state: match('b1.4 b3.5'), mode: 'solo', over: { hint: { t: 'bid', q: 4, f: 2 } }, taps: ['[data-shake]'] },
  wait: { state: match('b1.4 b3.5'), me: 1 },
  top: { state: match('b1.4 b10.1'), taps: ['[data-shake]'] },
  recap: { state: match('b5.4 l') },
  tall: { state: match('b4.1 l'), me: 1 },
  over: { state: match('b2.2 b3.5 b2.1 l b2.5 l b2.3 b4.2 l b2.2 l b1.1 l', { dice: 3 }) },
};

function Lifting({ bid }: { bid: string }): ReactElement {
  const before = useMemo(() => match(bid), [bid]);
  const [playing, setPlaying] = useState<LiarEvent[] | null>(null);
  useEffect(() => {
    if (playing) return;
    const timer = setTimeout(() => setPlaying(game.apply(before, { t: 'lift' }, before.turn).events as LiarEvent[]), 900);
    return () => clearTimeout(timer);
  }, [playing, before]);
  const done = useCallback(() => setPlaying(null), []);
  return <Bench state={before} over={{ playing, onPlayed: done, interactive: false }} />;
}

function Scene({ name }: { name: string }): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const { state, me, over, mode, taps = [] } = SCENES[name]!;
  useEffect(() => {
    const timers = taps.map((selector, i) => setTimeout(() => box.current?.querySelector<HTMLElement>(selector)?.click(), 200 + i * 2200));
    return () => timers.forEach(clearTimeout);
  }, [taps]);
  return <div ref={box} className="contents"><Bench state={state} me={me} over={over} mode={mode} /></div>;
}

const height = Number(query.get('h') ?? 436);
const box = { height, ['--table-view-h' as string]: `${height}px` };
const Frame = ({ name, children }: { name: string; children: ReactElement }): ReactElement | null =>
  only && !only.includes(name) ? null : <section style={box} className="flex flex-col items-center justify-center border-b border-line" aria-label={name}>{children}</section>;

const bid = query.get('play');
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {bid ? <Frame name="play"><Lifting bid={bid} /></Frame> : (
      <>
        {Object.keys(SCENES).map((name) => <Frame key={name} name={name}><Scene name={name} /></Frame>)}
        {(!only || only.includes('demos')) && PAGES.map(({ demo }) => <div key={demo} className="mx-auto my-3 h-[200px] w-[328px] rounded-card bg-surface-2"><Demo id={demo} /></div>)}
      </>
    )}
    <UiRoot />
  </StrictMode>,
);
