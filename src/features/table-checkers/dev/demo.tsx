// Development only; the app never loads it. Faces of the board below each other, without the shell.
//   ?only=fork,late   some of them     ?pages=1   the pictures of the rules     ?h=392   height of each box
import { StrictMode, useEffect, useRef, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { PAGES } from '../content';
import { demoOf } from '../Demos';
import { cellOf, game, legalMoves, position, type CkEvent, type CkMove, type CkState, type Sq } from '../rules';
import { View } from '../View';

type Props = ViewProps<CkState, CkMove, CkEvent>;
const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');
const height = Number(query.get('h') ?? 436);

const fork = position({ a: [1, 5, 9, 12], A: [4], b: [14, 22, 23, 32, 31], B: [29] }, 0);
const SCENES: Record<string, { state: CkState; me?: Seat; taps?: Sq[]; over?: Partial<Props> }> = {
  must: { state: { ...fork, taken: [7, 8], takenKings: [0, 1], last: { path: [18, 14], seat: 1 } } },
  fork: { state: fork, taps: [9, 18] },
  pick: { state: fork, taps: [9, 18, 27] },
  circle: { state: position({ A: [6], b: [9, 10, 17, 18, 32] }, 0), taps: [6, 13] },
  light: { state: { ...fork, turn: 1, first: 0, cells: fork.cells }, me: 1 },
  late: { state: { ...position({ A: [1, 14], B: [32, 18] }, 0), quiet: 64, taken: [10, 10], takenKings: [2, 1] }, taps: [1] },
  hint: { state: position({ a: [1, 6, 11], b: [21, 26, 30] }, 0), over: { hint: { path: [11, 15] } } },
  ghost: { state: position({ a: [1, 6, 11], b: [21, 26, 30] }, 1), over: { ghost: { path: [21, 17] } } },
};

function Scene({ state, me = 0, taps, over }: { state: CkState; me?: Seat; taps?: Sq[]; over?: Partial<Props> }): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const [proposed, setProposed] = useState<CkMove | null>(null);
  const mine = state.turn === me;
  const seat = (n: Seat) => ({ seat: n, who: `m${n}`, name: n ? 'Robin' : 'Sam', color: '#2f8f83', otter: null, isMe: n === me });
  const session = { mode: 'partner', seats: [seat(0), seat(1)], outcome: null, me, view: state } as unknown as TableSession<CkState, CkMove, CkEvent>;
  useEffect(() => {
    const timers = taps?.map((s, i) => setTimeout(() => box.current?.querySelector<HTMLElement>(`button[data-tb-cell="${cellOf(s)}"]`)?.click(), 60 * (i + 1)));
    return () => timers?.forEach(clearTimeout);
  }, [taps]);
  return (
    <div ref={box} className="w-full">
      <View
        session={session} view={state} me={me} legal={mine ? legalMoves(state, me) : []} interactive={mine} playing={null} onPlayed={() => undefined}
        propose={setProposed} proposed={proposed} cancel={() => setProposed(null)} ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints why={(line) => console.info(line)}
        say={() => undefined} phase={game.outcome(state) ? 'over' : mine ? 'play' : 'waiting'} names={['Sam', 'Robin']} lastEvents={null} policyFor={() => 'preview'} {...over}
      />
    </div>
  );
}

function Page({ i }: { i: number }): ReactElement {
  const { title, demo } = PAGES[i]!;
  const [Demo] = useState(() => demoOf(demo));
  return <div className="flex h-[200px] w-[328px] items-center justify-center overflow-hidden rounded-card bg-surface-2" title={title}><Demo /></div>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {query.get('pages') ? <div className="flex flex-col items-center gap-3 p-4">{PAGES.map((p, i) => <Page key={p.title} i={i} />)}</div> : (
      Object.entries(SCENES).map(([name, s]) => (only && !only.includes(name) ? null : (
        <section key={name} aria-label={name} style={{ height, ['--table-view-h' as string]: `${height}px` }} className="mb-2 flex flex-col items-center justify-center border-b border-line">
          <Scene {...s} />
        </section>
      )))
    )}
    <UiRoot />
  </StrictMode>,
);
