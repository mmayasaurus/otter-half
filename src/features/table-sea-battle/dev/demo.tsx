// Development only; the app never loads it. Every face of the chart below each other, without the shell.
//   ?only=anchor,aim   some of them     ?play=1   plays one volley over and over
import { StrictMode, useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import type { Seat } from '@/kits/table-core-kit';
import { RULES_PAGES } from '../content';
import { decode, game } from '../rules';
import type { SeaEvent, SeaState } from '../rules';
import { DemoChart } from '../Waters';
import { Bench, match, throwAt, unplaced, type Props } from './Bench';

const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');

const LATER = [throwAt(5, 12, 13), throwAt(9, 10, 27), throwAt(21, 29, 40), throwAt(31, 35, 44), throwAt(33, 50, 61), throwAt(39, 47, 56)];
const SCENES: Record<string, { state(): SeaState; me?: Seat; over?: Partial<Props> }> = {
  anchor: { state: () => unplaced() },
  aim: { state: () => match() },
  later: { state: () => match(LATER) },
  light: { state: () => match([], { light: true }) },
  wait: { state: () => match(LATER.slice(0, 3)) },
};

function Playing(): ReactElement {
  const before = useMemo(() => match(LATER), []);
  const events = useMemo(() => game.apply(before, decode(throwAt(17, 25, 38)), 0).events as SeaEvent[], [before]);
  const [playing, setPlaying] = useState<SeaEvent[] | null>(null);
  useEffect(() => {
    if (playing) return;
    const timer = setTimeout(() => setPlaying([...events]), 900);
    return () => clearTimeout(timer);
  }, [playing, events]);
  const done = useCallback(() => setPlaying(null), []);
  return <Bench state={before} over={{ playing, onPlayed: done, interactive: false }} />;
}

const box = { height: 436, ['--table-view-h' as string]: '436px' };
const Frame = ({ name, children }: { name: string; children: ReactElement }): ReactElement | null =>
  only && !only.includes(name) ? null : <section style={box} className="mb-3 flex flex-col items-center justify-center border-b border-line" aria-label={name}>{children}</section>;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {query.get('play') ? <Frame name="play"><Playing /></Frame> : (
      <>
        {Object.entries(SCENES).map(([name, s]) => <Frame key={name} name={name}><Bench state={s.state()} me={s.me} over={s.over} /></Frame>)}
        <div className="flex flex-wrap gap-3 p-4">{!only && RULES_PAGES.map((r) => r.demo && <DemoChart key={r.demo} id={r.demo} />)}</div>
      </>
    )}
    <UiRoot />
  </StrictMode>,
);
