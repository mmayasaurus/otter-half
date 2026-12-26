// Development only; the app never loads it. Every face of the table below each other, without the shell.
//   ?only=choose,place   some of them     ?play=14   plays that commit of the first script over and over     ?h=328   another height     ?text=200   large text
import { StrictMode, useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { DEFAULT_COMFORT, type Seat } from '@/kits/table-core-kit';
import { PAGES } from '../content';
import { demos } from '../demos';
import { game } from '../rules';
import type { GolfEvent, GolfState } from '../rules';
import { Bench, match, type Props } from './Bench';

const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');
const height = Number(query.get('h') ?? 436);

document.documentElement.style.fontSize = `${query.get('text') ?? 100}%`;

const SCENES: Record<string, { state: GolfState; me?: Seat; over?: Partial<Props>; solo?: boolean }> = {
  turnup: { state: match('first', 0).state },
  choose: { state: match('first', 10).state },
  pair: { state: match('first', 12).state, me: 1 },
  place: { state: match('first', 3).state },
  swap: { state: match('first', 3).state, over: { proposed: { t: 'swap', cell: 0 } } },
  take: { state: match('first', 10).state, over: { proposed: { t: 'take', cell: 3 } } },
  toss: { state: match('first', 3).state, over: { proposed: { t: 'toss', flip: 4 } } },
  theirs: { state: match('first', 5).state },
  last: { state: match('first', 18).state, me: 1 },
  lasttheirs: { state: match('first', 18).state },
  left: { state: match('first', 3).state, over: { comfort: { ...DEFAULT_COMFORT, leftHanded: true } } },
  holecard: { state: match('first', 19).state, solo: false },
  over: { state: match('first', 19, 0, { holes: 1 }).state },
};

function Playing({ n }: { n: number }): ReactElement {
  const { state, next } = useMemo(() => match('first', n), [n]);
  const [playing, setPlaying] = useState<GolfEvent[] | null>(null);
  useEffect(() => {
    if (playing) return;
    const timer = setTimeout(() => setPlaying([...next]), 900);
    return () => clearTimeout(timer);
  }, [playing, next]);
  const done = useCallback(() => setPlaying(null), []);
  return <Bench state={state} over={{ playing, onPlayed: done, interactive: false }} />;
}

const box = { height, ['--table-view-h' as string]: `${height}px` };
const Frame = ({ name, children }: { name: string; children: ReactElement }): ReactElement | null =>
  only && !only.includes(name) ? null : <section style={box} className="mb-3 flex flex-col items-center justify-center border-b border-line" aria-label={name}>{children}</section>;

const play = query.get('play');
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {play ? <Frame name="play"><Playing n={Number(play)} /></Frame> : (
      <>
        {Object.entries(SCENES).map(([name, s]) => <Frame key={name} name={name}><Bench id={`bench-${name}`} state={s.state} me={s.me} solo={s.solo} commitNo={game.toMove(s.state) === 'both' ? 0 : 1} over={s.over} /></Frame>)}
        {(!only || only.includes('pages')) && (
          <div className="flex flex-wrap gap-3 p-4">
            {PAGES.map(({ demo, title }) => {
              const Demo = demos[demo];
              return <div key={title} className="h-[200px] w-[328px] rounded-card border border-line bg-surface"><Demo /></div>;
            })}
          </div>
        )}
      </>
    )}
    <UiRoot />
  </StrictMode>,
);
