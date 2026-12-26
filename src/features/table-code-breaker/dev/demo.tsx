// Development only; the app never loads it. Every pane below each other, without the shell.
//   ?only=crack,over   some of them     ?letters=1   with letters     ?both=1   day and night side by side (720 px wide)
import { StrictMode, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import type { Seat } from '@/kits/table-core-kit';
import { RULES_PAGES, SYMBOLS } from '../content';
import { Demo } from '../Demo';
import type { CbState } from '../rules';
import { Letters, Limpet, SeaThing } from '../symbols';
import { Bench, QUICK, match, type Props } from './Bench';

const query = new URLSearchParams(location.search);
const only = query.get('only')?.split(',');

const HIDDEN_BOTH = ['0s4225 No crabs were harmed.', "1s0012 Think of what I'd do, then don't."];
const TEN = ['3333', '3334', '3335', '3343', '3344', '3345', '3353', '3354', '3355'].map((g) => `0g${g}`);
const FOUR = ['0123', '0145', '0014', '0012'].map((g) => `0g${g}`);
const THEIRS = ['0011', '2233', '4252', '4225'].map((g) => `1g${g}`);
const QUICK_DONE = [...HIDDEN_BOTH, ...FOUR, ...THEIRS];

const SCENES: Record<string, { state(): CbState; me?: Seat; over?: Partial<Props> }> = {
  hide: { state: () => match() },
  crack: { state: () => match([...HIDDEN_BOTH, ...FOUR.slice(0, 3)]) },
  first: { state: () => match(HIDDEN_BOTH) },
  ten: { state: () => match([...HIDDEN_BOTH, ...TEN]) },
  free: { state: () => match([...HIDDEN_BOTH, ...TEN, '0g5555'], { free: 0 }) },
  second: { state: () => match([...QUICK_DONE, '0s1111', '1s2222', '0g0011']) },
  waiting: { state: () => match(HIDDEN_BOTH.slice(0, 1)) },
  watching: { state: () => match([...HIDDEN_BOTH, ...FOUR, '0s1111', ...THEIRS.slice(0, 2)]) },
  over: { state: () => match(QUICK_DONE, { rules: QUICK }) },
  held: { state: () => match([...HIDDEN_BOTH, ...TEN, '0g5555', ...THEIRS], { rules: QUICK }) },
};

const height = Number(query.get('h') ?? 436);
const box = { height, ['--table-view-h' as string]: `${height}px` };

const Art = (): ReactElement => (
  <div className="flex flex-col items-center gap-3 p-4">
    {[96, 48, 28, 20].map((size) => <div key={size} className="flex flex-wrap items-center gap-2">{SYMBOLS.slice(0, 6).map((x, i) => <SeaThing key={x.name} sym={i} size={size} />)}<Limpet size={size} /></div>)}
    <Letters value>{<div className="flex gap-2">{SYMBOLS.slice(0, 6).map((x, i) => <SeaThing key={x.name} sym={i} size={44} />)}</div>}</Letters>
  </div>
);

const Panes = (): ReactElement => (
  <>
    {(!only || only.includes('art')) && <Art />}
    {Object.entries(SCENES).filter(([name]) => !only || only.includes(name)).map(([name, x]) => (
      <section key={name} style={box} className="mb-3 flex flex-col items-center justify-center border-b border-line" aria-label={name}>
        <Letters value={query.get('letters') === '1'}><Bench id={name} state={x.state()} me={x.me} over={x.over} /></Letters>
      </section>
    ))}
    {(!only || only.includes('rules')) && RULES_PAGES.map((r) => r.demo && <div key={r.demo} style={{ width: 328, height: 200 }} className="mx-auto mb-2 border border-line"><Demo id={r.demo} /></div>)}
  </>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {query.get('both') ? (
      <div className="flex">
        <div className="w-1/2"><Panes /></div>
        <div className="oh-night w-1/2 bg-bg text-ink"><Panes /></div>
      </div>
    ) : <Panes />}
    <UiRoot />
  </StrictMode>,
);
