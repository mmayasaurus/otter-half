// Development only; the app never loads it. Every face of the table below each other, without the shell.
//   ?only=lay,show   some of them     ?play=1   plays one commit over and over     ?h=560   the height of the View
import { StrictMode, useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import type { Seat } from '@/kits/table-core-kit';
import { PAGES } from '../content';
import { demos } from '../demos';
import { game, type CribEvent, type CribState } from '../rules';
import { Bench, finish, fresh, run, table, type Props } from './Bench';

const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');
const height = Number(query.get('h') ?? 436);

const D2 = (scores?: [number, number], rules = {}): CribState => table('7S 8H 9C KD', '8S 7D 6C 2H', 'QH', 'AS 3D 4C JD', scores, rules);
const BIG = (rules = {}): CribState => finish(table('7S 7H 8D KC', '5D 5C 6S JH', '9H', '2S 4S 8C QD', [38, 44], rules)).s;
const SCENES: Record<string, { state(): CribState; me?: Seat; over?: Partial<Props> }> = {
  toss: { state: () => fresh() },
  theirs: { state: () => run(fresh(), 'c:03').s, me: 1 },
  waiting: { state: () => run(fresh(), 'c:03').s },
  lay: { state: () => run(D2(), '7S 8S').s },
  long: { state: () => run(table('AS 2H 3C QD', '4H 5S 6D TC', '8C', '9S 9H JS KC'), 'AS 4H 3C 5S 2H').s, me: 1 },
  late: { state: () => run(D2(), '7S 8S 9C 7D KD').s, me: 1 },
  show: { state: () => BIG() },
  count: { state: () => BIG({ countIt: true }), me: 1 },
  over: { state: () => run(D2([119, 100]), '7S 8S 9C').s },
  home: { state: () => finish(table('7S 7H 8D KC', '5D 5C 6S JH', '9H', '2S 4S 8C QD', [104, 90])).s },
};

function Playing(): ReactElement {
  const before = useMemo(() => run(D2(), '7S 8S').s, []);
  const events = useMemo(() => run(before, '9C').events, [before]);
  const [playing, setPlaying] = useState<CribEvent[] | null>(null);
  useEffect(() => {
    if (playing) return;
    const timer = setTimeout(() => setPlaying([...events]), 1200);
    return () => clearTimeout(timer);
  }, [playing, events]);
  const done = useCallback(() => setPlaying(null), []);
  return <Bench state={game.viewFor!(before, 0)} over={{ playing, onPlayed: done, interactive: false }} />;
}

const box = { height, ['--table-view-h' as string]: `${height}px` };
const Frame = ({ name, children }: { name: string; children: ReactElement }): ReactElement | null =>
  only && !only.includes(name) ? null : <section style={box} className="mb-3 flex flex-col items-center justify-center overflow-hidden border-b border-line" aria-label={name}>{children}</section>;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {query.get('play') ? <Frame name="play"><Playing /></Frame> : (
      <>
        {Object.entries(SCENES).map(([name, s]) => <Frame key={name} name={name}><Bench id={`${name}${Date.now()}`} state={s.state()} me={s.me} over={s.over} /></Frame>)}
        {!only && PAGES.map((r) => { const Demo = demos[r.demo]; return <div key={r.demo} className="flex justify-center p-2"><Demo /></div>; })}
      </>
    )}
    <UiRoot />
  </StrictMode>,
);
