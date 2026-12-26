// The kit's own page. Open it plain for a gallery of everything (no sign-in needed), or with ?bench=<id> for
// the two-phone bench. ?theme=dark, ?skin=shell, ?from=Trays (skip the parts before that title) preset the
// gallery. Development only; the app never loads it.
import { StrictMode, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Card, Chip, Screen, SegmentedControl, UiRoot } from '@/core/ui';
import {
  DICE_SKINS, Die, DiceSkinPicker, DiceTray, HIDDEN, PipFace, RollButton, RollHistory, RollsButton, luckReport, rerollUnheld,
  rollDice, type DiceSkinId, type RollRecord,
} from '..';
import { WORKED, roll } from '../fixtures';
import { Bench } from './bench';
import { LuckCard } from './LuckCard';

const query = new URLSearchParams(location.search);
const theme = query.get('theme');
if (theme) document.documentElement.dataset.theme = theme;

const NAMES: [string, string] = ['Pebble', 'Marlow'];
const ROLLS: RollRecord[] = [
  roll(1, 0, [6, 2, 6, 4, 1]),
  roll(2, 0, [6, 3, 6, 6, 5], [true, false, true, false, false]),
  roll(3, 0, [6, 6, 6, 6, 2], [true, false, true, true, false]),
  roll(4, 1, [1, 3, 3, 5, 2]),
  roll(5, 1, [4, 3, 3, 1, 6], [false, true, true, false, false]),
];

const PARTS = ['Roll and hold', 'States', 'Faces', 'Trays', 'Scoring dice', 'Seven and twelve', 'Shaking', 'Under a cup', 'One big die', 'Domino halves', 'Roll button', 'Luck', 'History', 'Dice style'] as const;
const from = PARTS.findIndex((p) => p === query.get('from'));

function Part({ title, children }: { title: (typeof PARTS)[number]; children: ReactNode }): ReactElement | null {
  if (PARTS.indexOf(title) < from) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg">{title}</h2>
      {children}
    </section>
  );
}

function LiveTray({ skin }: { skin: DiceSkinId }): ReactElement {
  const [state, setState] = useState({ cur: { seed: 'driftwood-demo', n: 0 }, dice: [0, 0, 0, 0, 0], held: [] as boolean[], no: 0, left: 3 });
  const [rolling, setRolling] = useState(false);
  const [speed, setSpeed] = useState<'0.5' | '1' | '2' | 'off'>('1');
  const go = (): void => {
    setState((s) => {
      const r = s.left === 3 ? null : rerollUnheld(s.cur, s.dice, s.held);
      if (r) return { ...s, cur: r.cur, dice: r.dice, no: s.no + 1, left: s.left - 1 };
      const [dice, cur] = rollDice(s.cur, 5);
      return { cur, dice, held: [], no: s.no + 1, left: 2 };
    });
    setRolling(true);
  };
  return (
    <Card>
      <DiceTray
        dice={state.dice} held={state.held} rolling={rolling} rollId={state.no} skin={skin} announce
        speed={speed === 'off' ? 'off' : (Number(speed) as 0.5 | 1 | 2)}
        selectable={state.dice.map(() => state.left < 3 && state.left > 0)}
        onToggle={(i) => setState((s) => ({ ...s, held: s.dice.map((_, k) => (k === i ? !s.held[k] : s.held[k] === true)) }))}
        onSettled={() => setRolling(false)}
      />
      <div className="mt-3 flex flex-col gap-3">
        <RollButton left={state.left} disabled={rolling} onRoll={go} />
        <SegmentedControl label="Speed" options={['0.5', '1', '2', 'off'] as const} value={speed} onChange={setSpeed} size="sm" />
        <Button variant="ghost" onClick={() => setState((s) => ({ ...s, dice: [0, 0, 0, 0, 0], held: [], left: 3 }))}>New turn</Button>
      </div>
    </Card>
  );
}

function Cup({ skin }: { skin: DiceSkinId }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <DiceTray dice={open ? [2, 5, 5, 1, 4] : [HIDDEN, HIDDEN, HIDDEN, HIDDEN, HIDDEN]} skin={skin} rollId="cup" />
      <Button variant="secondary" block onClick={() => setOpen(!open)}>{open ? 'Cover the dice' : 'Turn them up'}</Button>
    </Card>
  );
}

function Domino({ a, b }: { a: number; b: number }): ReactElement {
  return (
    <span className="inline-flex flex-col items-center rounded-control border border-line-strong bg-surface p-1 text-ink shadow-card">
      <PipFace value={a} size={40} />
      <span className="h-px w-8 bg-line-strong" />
      <PipFace value={b} size={40} />
    </span>
  );
}

function Gallery(): ReactElement {
  const [skin, setSkin] = useState<DiceSkinId>((query.get('skin') as DiceSkinId | null) ?? 'pebble');
  const [spin, setSpin] = useState(false);
  useEffect(() => {
    if (!spin) return;
    const timer = setTimeout(() => setSpin(false), 700);
    return () => clearTimeout(timer);
  }, [spin]);
  return (
    <Screen title="Dice Kit" subtitle="Everything in the drawer" back={false} tone="play" headerExtra={
      <SegmentedControl label="Skin" value={skin} onChange={setSkin} size="sm" options={DICE_SKINS.map((s) => ({ value: s.id, label: s.name }))} />
    }>
      <div className="flex flex-col gap-7 pb-10">
        <Part title="Roll and hold"><LiveTray skin={skin} /></Part>
        <Part title="States">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-5">
            {([
              ['rest', {}], ['held', { held: true }], ['set aside', { locked: true }], ['partner', { ghostHeld: true }], ['glow', { glow: true }],
              ['dimmed', { dimmed: true }], ['hidden', { value: HIDDEN }], ['empty', { value: 0 }], ['twelve', { value: 12 }],
            ] as const).map(([name, p]) => (
              <span key={name} className="flex w-14 flex-col items-center gap-3 text-xs text-ink-2"><Die value={5} skin={skin} {...p} />{name}</span>
            ))}
          </div>
        </Part>
        <Part title="Faces">
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => <Die key={v} value={v} skin={skin} size={48} />)}
          </div>
        </Part>
        <Part title="Trays">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <DiceTray key={n} skin={skin} rollId={n} label={`${n} dice`} dice={[6, 3, 5, 2, 4, 1].slice(0, n)} held={[n > 1, false, n > 3]} locked={[false, n > 4]} ghostHeld={[false, false, false, n > 3]} onToggle={() => {}} />
          ))}
        </Part>
        <Part title="Scoring dice">
          <DiceTray
            skin={skin} rollId={4} label="Scoring dice" dice={[1, 5, 3, 1, 2, 5]} locked={[true, true]} held={[false, false, false, true]}
            glow={[false, false, false, false, false, true]} heldLabel="picked" onToggle={() => {}}
          />
          <DiceTray skin={skin} rollId={7} size={44} label="Lead die" dice={[6, 3]} glow={[true]} locked={[false, true]} onToggle={() => {}} />
          <Card><DiceTray skin={skin} rollId={2} label="On a card" dice={[4, 4, 1, 6, 2]} glow={[true, true]} ghostHeld={[false, false, true]} /></Card>
        </Part>
        <Part title="Seven and twelve">
          <DiceTray skin={skin} rollId={3} dice={[1, 2, 3, 4, 5, 6, 1]} />
          <DiceTray skin={skin} rollId={9} dice={[1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1]} held={[false, true]} />
        </Part>
        <Part title="Shaking"><DiceTray skin={skin} shaking dice={[4, 2, 6]} held={[true]} /></Part>
        <Part title="Under a cup"><Cup skin={skin} /></Part>
        <Part title="One big die">
          <div className="flex items-center gap-5"><Die value={6} size={96} skin={skin} rolling={spin} onTap={() => setSpin(true)} /><Button onClick={() => setSpin(true)}>Tumble</Button></div>
        </Part>
        <Part title="Domino halves"><div className="flex gap-3"><Domino a={5} b={0} /><Domino a={9} b={6} /><Domino a={3} b={4} /></div></Part>
        <Part title="Roll button">
          <RollButton left={0} onRoll={() => {}} />
          <RollButton busy left={1} onRoll={() => {}} />
        </Part>
        <Part title="Luck"><LuckCard report={luckReport(WORKED, { names: NAMES })} names={NAMES} /></Part>
        <Part title="History">
          <Card><RollHistory rolls={ROLLS} names={NAMES} highlight={[3]} /></Card>
          <Card><RollHistory rolls={[]} names={NAMES} /></Card>
          <div className="flex gap-2"><RollsButton rolls={ROLLS} names={NAMES} /><Chip>a chip beside it</Chip></div>
        </Part>
        <Part title="Dice style"><Card><DiceSkinPicker /></Card></Part>
      </div>
    </Screen>
  );
}

const bench = query.get('bench');
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {bench ? <Bench id={bench} /> : <Gallery />}
    <UiRoot />
  </StrictMode>,
);
