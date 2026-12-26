// Development only; the app never loads it. The table in 360 × 436 boxes, the least the shell gives it, without the shell.
//   ?only=ten,twenty   some of them     ?play=draw   plays one commit over and over
import { StrictMode, useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { PAGES } from '../content';
import { demos } from '../demos';
import { decode, game, type CrazyEvent, type CrazyState } from '../rules';
import { Bench, position, type Position, type Props } from './Bench';

const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');

const TWENTY = 'AS 3S 6S 9S QS 2H 5H 8H JH KH 3C 4C 7C TC KC 2D 6D 9D QD KD';
const SCENES: Record<string, { at: Position; over?: Partial<Props> }> = {
  seven: { at: { mine: '7H 2H KS 4D 8C 9S QD', pile: '4C TC TH' } },
  ten: { at: { mine: '7H 2H KS 4D 8C 9S QD 3C AS JH', pile: '4C TH' } },
  eleven: { at: { mine: '7H 2H KS 4D 8C 9S QD 3C AS JH 6D', pile: '4C TH' } },
  twenty: { at: { mine: TWENTY, pile: '4S TS', theirs: 12 } },
  picker: { at: { mine: '7H 2H KS 4D 8C 9S QD', pile: '4C TH' }, over: { proposed: { t: 'play', card: 46, suit: 'spades' } } },
  'picker-twenty': { at: { mine: TWENTY, pile: '4S TS', theirs: 12 }, over: { proposed: { t: 'play', card: 20 } } },
  named: { at: { mine: '7H 2H KC 4D', pile: '4C 3C 8H', suit: 'spades', by: 1, theirs: 1 } },
  last: { at: { mine: '7H', pile: '4C 3C 2H', theirs: 4 } },
  empty: { at: { mine: '7S 2C KC 4D', pile: '4C 3C 9H', stock: 0 } },
  dry: { at: { mine: '7S 2C KC 9D', pile: '4C 3C 9H', stock: 0, reshuffles: 2 } },
  wait: { at: { mine: '7S 2C KC 9D', pile: '4C 3C 9H', turn: 1 } },
};

const between = (theirs: string, m: string, o: Partial<Position> = {}): CrazyState =>
  game.apply(position({ mine: m.slice(2, 4), theirs, pile: '4C 3H', scores: [31, 48], handNo: 3, ...o }), decode(m), 0).state;
const ENDS: Record<string, CrazyState> = {
  between: between('8S KD 3C 2D', 'p:7H'),
  'between-many': between(TWENTY, 'p:7H'),
  over: between('8S KD 3C', 'p:7H', { scores: [80, 48] }),
  counted: [0, 1].reduce<CrazyState>(
    (s) => game.apply(s, { t: 'pass' }, s.turn).state, position({ mine: '4S 9D JC', theirs: 'KC 2C', pile: '5H', stock: 0, scores: [31, 48], handNo: 3 })),
};

const PLAYS: Record<string, [Position, string]> = {
  play: [{ mine: '7H 2H KS 4D 8C 9S QD', pile: '4C TC TH' }, 'p:7H'],
  eight: [{ mine: '7H 2H KS 4D 8C 9S QD', pile: '4C TC TH' }, 'p:8C>S'],
  draw: [{ mine: '7H 2H KS 4D 8C 9S QD', pile: '4C TC TH' }, 'd'],
  shuffle: [{ mine: '7S 2C KC 4D', pile: '4C 3C AS 2S 9H', stock: 0 }, 'd'],
  out: [{ mine: '7H', theirs: '8S KD 3C 2D', pile: '4C TH' }, 'p:7H'],
};

function Playing({ name }: { name: string }): ReactElement {
  const [at, code] = PLAYS[name]!;
  const before = useMemo(() => position(at), [at]);
  const { state, events } = useMemo(() => game.apply(before, decode(code), 0), [before, code]);
  const [stage, setStage] = useState<{ playing: CrazyEvent[] | null; view: CrazyState }>({ playing: null, view: before });
  useEffect(() => {
    if (stage.playing) return;
    const timer = setTimeout(() => setStage(stage.view === before ? { playing: [...events] as CrazyEvent[], view: before } : { playing: null, view: before }), 1400);
    return () => clearTimeout(timer);
  }, [stage, before, events]);
  const done = useCallback(() => setStage({ playing: null, view: state }), [state]);
  return <Bench state={before} over={{ view: game.viewFor!(stage.view, 0), playing: stage.playing, onPlayed: done, interactive: !stage.playing && stage.view === before }} />;
}

const box = { height: 436, ['--table-view-h' as string]: '436px' };
const Frame = ({ name, children }: { name: string; children: ReactElement }): ReactElement | null =>
  only && !only.includes(name) ? null : <section style={box} className="mb-3 flex flex-col items-center justify-center overflow-hidden border-b border-line" aria-label={name} data-scene={name}>{children}</section>;

const play = query.get('play');
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {play ? <Frame name={play}><Playing name={play} /></Frame> : (
      <>
        {Object.entries(SCENES).map(([name, s]) => <Frame key={name} name={name}><Bench state={position(s.at)} over={s.over} /></Frame>)}
        {Object.entries(ENDS).map(([name, s]) => <Frame key={name} name={name}><Bench state={s} me={1} /></Frame>)}
        <div className="flex flex-col gap-3 p-4">{!only && PAGES.map(({ demo }) => demo && <div key={demo} style={{ width: 328, height: 200 }}>{demos[demo]()}</div>)}</div>
      </>
    )}
    <UiRoot />
  </StrictMode>,
);
