// Development only; the app never loads it. Every face of the table below each other, without the shell.
//   ?only=start,card   some of them     ?play=draw|lay|out   plays one commit over and over
import { StrictMode, useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import type { Seat } from '@/kits/table-core-kit';
import { PAGES } from '../content';
import { Demo } from '../Demos';
import { CLASSIC, decodeMove, game } from '../rules';
import type { DominoEvent, DominoState } from '../rules';
import { Bench, V1, begin, crowded, play, upTo, type Props } from './Bench';

const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');
const TO50 = { ...CLASSIC, target: 50 as const };

const SCENES: Record<string, { state(): DominoState; me?: Seat; over?: Partial<Props> }> = {
  start: { state: () => begin(), me: 1 },
  middle: { state: () => play(begin(), upTo(16)), me: 0 },
  draw: { state: () => play(begin(), upTo(17)), me: 1 },
  waiting: { state: () => play(begin(), upTo(17)), me: 0 },
  crowded: { state: crowded },
  card: { state: () => play(begin('otter', TO50), V1) },
  theirs: { state: () => play(begin('otter', TO50), V1), me: 1 },
  lead: { state: () => play(begin('otter', TO50), `${V1} 0n`) },
  over: { state: () => play(begin('otter', { ...CLASSIC, target: 1 }), V1) },
};

const PLAYS: Record<string, { from: number; me: Seat }> = { draw: { from: 13, me: 1 }, theirs: { from: 13, me: 0 }, lay: { from: 14, me: 1 }, out: { from: 24, me: 0 } };
function Playing({ which }: { which: string }): ReactElement {
  const { from, me } = PLAYS[which] ?? PLAYS.draw!;
  const before = useMemo(() => play(begin(), upTo(from)), [from]);
  const events = useMemo(() => {
    const code = V1.split(' ')[from]!;
    return game.apply(before, decodeMove(code.slice(1)), Number(code[0]) as Seat).events.map((e) => {
      const { secret, ...open } = e as DominoEvent & { secret?: unknown };
      return (e.seat === me || secret === undefined ? e : open) as DominoEvent;
    });
  }, [before, from, me]);
  const [playing, setPlaying] = useState<DominoEvent[] | null>(null);
  useEffect(() => {
    if (playing) return;
    const timer = setTimeout(() => setPlaying([...events]), 900);
    return () => clearTimeout(timer);
  }, [playing, events]);
  const done = useCallback(() => setPlaying(null), []);
  return <Bench state={before} me={me} over={{ playing, onPlayed: done, interactive: false }} />;
}

const height = Number(query.get('h')) || 436;
const box = { height, ['--table-view-h' as string]: `${height}px` };
const Frame = ({ name, children }: { name: string; children: ReactElement }): ReactElement | null =>
  only && !only.includes(name) ? null : <section style={box} className="mb-3 flex flex-col items-center justify-center border-b border-line" aria-label={name}>{children}</section>;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {query.get('play') ? <Frame name="play"><Playing which={query.get('play')!} /></Frame> : (
      <>
        {Object.entries(SCENES).map(([name, s]) => <Frame key={name} name={name}><Bench id={name} state={s.state()} me={s.me} over={s.over} /></Frame>)}
        <div className="flex flex-col gap-3 p-4">{!only && PAGES.map((page) => <Demo key={page.demo} id={page.demo} />)}</div>
      </>
    )}
    <UiRoot />
  </StrictMode>,
);
