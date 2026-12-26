// Development only; the app never loads it. Faces of the board below each other, without the shell.
//   ?only=opening,late   some of them     ?pages=1   the pictures of the rules     ?h=436   height of each box
//   ?time=1   how long the longest lists of plays take on this machine
import { StrictMode, useEffect, useRef, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { DEFAULT_COMFORT, type Seat } from '@/kits/table-core-kit';
import { cellAt } from '../board';
import { RULES_PAGES } from '../Demos';
import { canonicalPlays } from '../moves';
import type { Props } from '../playback';
import { legalMoves, newState, type BgEvent, type BgMove, type BgRules, type BgState } from '../rules';
import { side } from '../testkit';
import { View } from '../View';

const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');
const height = Number(query.get('h') ?? 436);

const fresh = (start: BgRules['start']): BgState => newState({ start }, { seed: 'bench', n: 0 });
const at = (mine: string, theirs: string, dice: [number, number] | null, o: Partial<BgState> = {}): BgState => ({
  ...fresh('classic'), pts: [side(mine), side(theirs)], phase: dice ? 'move' : 'roll', turn: 0, dice, turnNo: 9, last: { seat: 1, dice: [4, 2], steps: [] }, ...o,
});
const MIDDLE = ['24:1 13:3 8:3 7:2 6:4 5:2', '24:2 13:7 8:1 6:3 4:2'] as const;
const LAST = { seat: 1 as Seat, dice: [4, 2] as [number, number], steps: [{ from: 8, to: 4, die: 4, hit: false }, { from: 6, to: 4, die: 2, hit: false }] };

const SCENES: Record<string, { state: BgState; me?: Seat; taps?: number[]; over?: Partial<Props> }> = {
  opening: { state: fresh('classic'), me: fresh('classic').turn },
  hyper: { state: fresh('hyper'), me: fresh('hyper').turn === 0 ? 1 : 0 },
  middle: { state: at(...MIDDLE, [6, 3], { last: LAST }) },
  spent: { state: at(...MIDDLE, [6, 3], { last: LAST }), taps: [13, 7] },
  double: { state: at(...MIDDLE, [2, 2], { last: LAST }), taps: [13] },
  roll: { state: at(...MIDDLE, null, { last: LAST }) },
  waiting: { state: at(...MIDDLE, [4, 4], { last: LAST, turn: 1 }) },
  bar: { state: at('bar:2 13:4 8:3 6:6', '24:1 22:1 13:5 6:5 5:3', [6, 3]) },
  ask: { state: at('10:1 9:1 24:1 6:2 off:10', '1:2 2:3 3:3 4:2 off:5', [4, 3]), taps: [6] },
  home: { state: at('6:2 5:2 3:3 2:1 off:7', '6:1 4:2 2:3 1:4 off:5', [6, 1]), taps: [6] },
  late: { state: at('2:1 off:14', '3:2 1:1 off:12', null) },
  hint: { state: at(...MIDDLE, [6, 3]), over: { hint: { t: 'play', steps: [{ from: 13, die: 6 }, { from: 13, die: 3 }] } } },
};

function Scene({ state, me = 0, taps, over }: { state: BgState; me?: Seat; taps?: number[]; over?: Partial<Props> }): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const [proposed, setProposed] = useState<BgMove | null>(null);
  const [line, setLine] = useState('');
  const mine = state.turn === me && state.phase !== 'over';
  const seat = (n: Seat) => ({ seat: n, who: `m${n}`, name: n ? 'Robin' : 'Sam', color: '#2f8f83', otter: null, isMe: n === me });
  const rolled: BgEvent[] = [{ t: 'roll', seat: 0, dice: [4, 2] }];
  const [session] = useState(() => ({
    matchId: 'bench', mode: 'partner', seats: [seat(0), seat(1)], outcome: null, me, view: state, commitNo: 4, online: true, fair: { words: ['kelp', 'lantern', 'drift', 'cove'] },
    history: () => Promise.resolve(state.turnNo ? Array.from({ length: 14 }, (_, n) => ({ n, seat: (n % 2) as Seat, events: rolled })) : []),
  }) as unknown as Props['session']);
  useEffect(() => {
    const timers = taps?.map((own, i) => setTimeout(() => box.current?.querySelector<HTMLElement>(`button[data-tb-cell="${cellAt(me, own)}"]`)?.click(), 500 * (i + 1)));
    return () => timers?.forEach(clearTimeout);
  }, [taps, me]);
  return (
    <div ref={box} className="w-full">
      <View
        session={session} view={state} me={me} legal={mine ? legalMoves(state, me) : []} interactive={mine} playing={null} onPlayed={() => undefined}
        propose={setProposed} proposed={proposed} cancel={() => setProposed(null)} ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints why={setLine} say={setLine}
        phase={state.over ? 'over' : mine ? 'play' : 'waiting'} names={['Sam', 'Robin']} lastEvents={null} policyFor={() => 'preview'} {...over}
      />
      <p className="mt-1 text-center text-xs text-ink-3">{line}</p>
    </div>
  );
}

function Page({ i }: { i: number }): ReactElement {
  const { title, demo: Demo } = RULES_PAGES[i]!;
  return <div className="flex h-[200px] w-[328px] items-center justify-center overflow-hidden rounded-card bg-surface-2" title={title}>{Demo && <Demo />}</div>;
}

function Timing(): ReactElement {
  const [lines] = useState(() => [['6:3 8:3 10:3 13:3 15:3', '1:15'], ['24:2 13:5 8:3 6:5', '24:2 13:5 8:3 6:5'], [...MIDDLE]].flatMap(([mine, theirs]) => ([1, 2, 3] as const).map((d) => {
    const pts = [side(mine!), side(theirs!)] as const;
    const before = performance.now();
    const plays = canonicalPlays(pts, 0, [d, d]).length;
    return `${mine} on ${d}-${d}: ${plays} plays in ${(performance.now() - before).toFixed(1)} ms`;
  })));
  return <pre className="p-4 text-xs">{lines.join('\n')}</pre>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {query.get('time') ? <Timing /> : query.get('pages') ? <div className="flex flex-col items-center gap-3 p-4">{RULES_PAGES.map((page, i) => <Page key={page.title} i={i} />)}</div> : (
      Object.entries(SCENES).map(([name, s]) => (only && !only.includes(name) ? null : (
        <section key={name} aria-label={name} style={{ height, ['--table-view-h' as string]: `${height}px` }} className="mb-6 flex flex-col items-center justify-center border-b border-line">
          <Scene {...s} />
        </section>
      )))
    )}
    <UiRoot />
  </StrictMode>,
);
