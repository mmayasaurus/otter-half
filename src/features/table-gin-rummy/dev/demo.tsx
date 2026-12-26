// Development only; the app never loads it. Every face of the table below each other, without the shell.
//   ?only=shed,knock   some of them     ?play=knock   plays one move over and over (draw, take, let, knock, gin, under, void, pass)
//   ?large=1           large indexes    ?h=430        height of the table area
import { StrictMode, useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { CardStyleProvider, cardCode } from '@/kits/table-cards-kit';
import type { Seat } from '@/kits/table-core-kit';
import { RULES_PAGES } from '../content';
import { Demo } from '../demos';
import { decode, game, type GinEvent, type GinMove, type GinState } from '../rules';
import { Bench, type Props } from './Bench';
import { play, position, readyToKnock } from './positions';

const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');
const height = Number(query.get('h') ?? 436);

const NICE: [string, string] = ['4H 5H 6H 9S 9D KC QD JD 2S 7C', '3S 3D 3H TS TD TH 7H 8H 2C 6S'];
const shed = (): GinState => position({ hands: [`${NICE[0]} 9C`, NICE[1]], pile: 'KS 8C', phase: 'shed', over: { picked: [[], []] } });
const spare = (s: GinState): string => cardCode(s.hands[0].at(-1)!);
const knocked = (id: Parameters<typeof readyToKnock>[0], o?: Parameters<typeof readyToKnock>[1]): GinState => {
  const s = readyToKnock(id, o);
  return play(s, `k:${spare(s)}`);
};
const SCENES: Record<string, { state(): GinState; from?(): GinState; me?: Seat; over?: Partial<Props> }> = {
  offer: { state: () => position({ hands: NICE, pile: '9C', phase: 'offer', stock: 31, over: { turns: 0, passes: 0 } }), over: { phase: 'catchup' } },
  draw: { state: () => position({ hands: NICE, pile: 'KS 9C' }) },
  shed: { state: shed },
  lifted: { state: shed, over: { proposed: { t: 'discard', card: shed().hands[0][5]! } } },
  knock: { state: () => readyToKnock('S2') },
  gin: { state: () => readyToKnock('S5') },
  wait: { state: () => position({ hands: NICE, pile: 'KS 9C', turn: 1 }) },
  panel: { from: () => readyToKnock('S2'), state: () => knocked('S2') },
  under: { from: () => readyToKnock('S4'), state: () => knocked('S4'), me: 1 },
  end: { state: () => knocked('S2', { rules: { target: 1 } }) },
};

/** A scene that has just come about: the table remembers what was there before. */
function Scene({ name }: { name: string }): ReactElement {
  const s = SCENES[name]!;
  const [from, setFrom] = useState(s.from);
  useEffect(() => setFrom(undefined), []);
  const state = useMemo(() => from ?? s.state(), [from, s]);
  return <Bench state={state} me={s.me} over={s.over} />;
}

const S = readyToKnock;
const PLAYS: Record<string, () => { before: GinState; code: string }> = {
  draw: () => ({ before: position({ hands: NICE, pile: 'KS 8C', next: '9C' }), code: 'd' }),
  take: () => ({ before: position({ hands: NICE, pile: 'KS 9C' }), code: 't' }),
  let: () => ({ before: shed(), code: 'x:KC' }),
  pass: () => ({ before: position({ hands: NICE, pile: '9C', phase: 'offer', over: { turns: 0, passes: 0 } }), code: 'p' }),
  knock: () => ({ before: S('S2'), code: `k:${spare(S('S2'))}` }),
  gin: () => ({ before: S('S5'), code: `k:${spare(S('S5'))}` }),
  under: () => ({ before: S('S3'), code: `k:${spare(S('S3'))}` }),
  void: () => ({ before: position({ hands: [`${NICE[0]} 9C`, NICE[1]], pile: 'KS 8C', phase: 'shed', stock: 2 }), code: 'x:KC' }),
};

function Playing({ what, me }: { what: string; me: Seat }): ReactElement {
  const { before, code } = useMemo(() => PLAYS[what]!(), [what]);
  const move = useMemo(() => decode(code) as GinMove, [code]);
  const done = useMemo(() => game.apply(before, move, before.turn), [before, move]);
  const [at, setAt] = useState<{ step: 'before' | 'playing' | 'after'; round: number }>({ step: 'before', round: 0 });
  useEffect(() => {
    if (at.step === 'playing') return;
    const timer = setTimeout(() => setAt((a) => (a.step === 'before' ? { ...a, step: 'playing' } : { step: 'before', round: a.round + 1 })), at.step === 'before' ? 900 : 2200);
    return () => clearTimeout(timer);
  }, [at]);
  const playing = useMemo(() => (at.step === 'playing' ? (done.events.map((e) => game.eventFor?.(e, me) ?? e) as GinEvent[]) : null), [at.step, done, me]);
  const played = useCallback(() => setAt((a) => ({ ...a, step: 'after' })), []);
  return <Bench key={at.round} me={me} state={at.step === 'after' ? done.state : before} over={{ playing, onPlayed: played, interactive: false, phase: 'waiting' }} />;
}

const box = { height, ['--table-view-h' as string]: `${height}px` };
const Frame = ({ name, children }: { name: string; children: ReactElement }): ReactElement | null =>
  only && !only.includes(name) ? null : <section style={box} className="mb-3 flex flex-col items-center justify-center border-b border-line" aria-label={name}>{children}</section>;

const what = query.get('play');
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CardStyleProvider value={{ fourColour: false, largeIndex: query.get('large') === '1', back: 'kelp-weave', drag: true, speed: 1, leftHanded: query.get('left') === '1' }}>
      {what ? <Frame name={what}><Playing what={what} me={query.get('me') === '1' ? 1 : 0} /></Frame> : (
        <>
          {Object.keys(SCENES).map((name) => <Frame key={name} name={name}><Scene name={name} /></Frame>)}
          <div className="flex flex-col items-center gap-3 p-4">
            {(!only || only.includes('rules')) && RULES_PAGES.map((r) => (
              <div key={r.demo} className="flex h-[200px] w-full max-w-[328px] items-center justify-center overflow-hidden rounded-card bg-surface-2"><Demo id={r.demo} /></div>
            ))}
          </div>
        </>
      )}
    </CardStyleProvider>
    <UiRoot />
  </StrictMode>,
);
