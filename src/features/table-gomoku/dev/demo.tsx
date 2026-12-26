// Development only; the app never loads it. Moments of a match below each other, without the shell.
//   ?only=choice,five   some of them     ?pages=1   the pictures of the rules     ?h=440   height of each box     ?font=28   text size
import { StrictMode, useMemo, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { PAGES } from '../content';
import { demos } from '../demos';
import { CLASSIC, game, type GomokuEvent, type GomokuMove, type GomokuRules, type GomokuState } from '../rules';
import { View } from '../View';

type Props = ViewProps<GomokuState, GomokuMove, GomokuEvent>;
const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');
const height = Number(query.get('h') ?? 440);
if (query.get('font')) document.documentElement.style.fontSize = `${query.get('font')}px`;

const stone = (cell: number): GomokuMove => ({ t: 'stone', cell });
interface SceneProps {
  codes: string;
  rules?: Partial<GomokuRules>;
  me?: Seat;
  over?: Partial<Props>;
}
const SCENES: Record<string, SceneProps> = {
  empty: { codes: '' },
  preview: { codes: '84', over: { proposed: stone(98) } },
  watching: { codes: '84 85', me: 1, over: { ghost: stone(98) } },
  choice: { codes: '84 85 98', me: 1 },
  lined: { codes: '84 85 98', me: 1, over: { proposed: { t: 'take', tone: 'light' } } },
  waiting: { codes: '84 85 98', over: { ghost: { t: 'take', tone: 'dark' } } },
  threats: { codes: '84 85 98 l 71 70 72 69 73 30 74 32', me: 1 },
  hint: { codes: '84 85 98 l 71 70 72', over: { hint: stone(73) } },
  five: { codes: '84 85 98 l 71 70 72 69 73 30 74 32 75' },
  quick: { codes: '39 33 61 l 40 41', rules: { size: 9 }, me: 1 },
};
const NAMES: [string, string] = ['Sam', 'Robin'];

function Scene({ codes, rules, me = 0, over }: SceneProps): ReactElement {
  const state = useMemo(() => {
    let s = game.setup({ ...CLASSIC, ...rules }, { seed: 'x', n: 0 }, { firstSeat: 0 });
    for (const code of codes.split(' ').filter(Boolean)) s = game.apply(s, game.decode!(code), s.turn).state;
    return s;
  }, [codes, rules]);
  const [proposed, setProposed] = useState<GomokuMove | null>(over?.proposed ?? null);
  const mine = !state.over && state.turn === me;
  const seat = (n: Seat) => ({ seat: n, who: `m${n}`, name: NAMES[n], color: '#2f8f83', otter: null, isMe: n === me });
  const session = { mode: 'partner', seats: [seat(0), seat(1)], outcome: null, me, view: state } as unknown as TableSession<GomokuState, GomokuMove, GomokuEvent>;
  return (
    <View
      session={session} view={state} me={me} legal={game.legalMoves(state, me)} interactive={mine} playing={null} onPlayed={() => undefined}
      propose={setProposed} cancel={() => setProposed(null)} ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints why={(line) => console.info(line)}
      say={(line) => console.info(line)} phase={state.over ? 'over' : mine ? 'play' : 'waiting'} names={NAMES} lastEvents={null} policyFor={() => 'preview'} {...over} proposed={proposed}
    />
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {query.get('pages') ? (
      <div className="flex flex-col items-center gap-3 p-4">
        {PAGES.map(({ title, demo }) => {
          if (!demo) return null;
          const Demo = demos[demo];
          return <div key={title} title={title} className="flex h-[200px] w-[328px] items-center justify-center overflow-hidden rounded-card bg-surface-2"><Demo /></div>;
        })}
      </div>
    ) : (
      Object.entries(SCENES).map(([name, s]) => (only && !only.includes(name) ? null : (
        <section key={name} aria-label={name} style={{ height, ['--table-view-h' as string]: `${height}px` }} className="mb-2 flex flex-col items-center justify-center border-b border-line">
          <Scene {...s} />
        </section>
      )))
    )}
    <UiRoot />
  </StrictMode>,
);
