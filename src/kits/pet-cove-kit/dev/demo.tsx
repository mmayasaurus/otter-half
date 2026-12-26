// The Cove Engine on one page. "Looks" draws every component from plain data (no session needed); "Live" drives
// the real engine and appears when this tab is signed in. ?view=live|looks picks one, ?theme=dark the night theme.
import { StrictMode, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { usePresence, useSession } from '@/core/sdk';
import { day, useSpaceSetting, useWallet } from '@/core/services';
import { Button, Card, Section, UiRoot } from '@/core/ui';
import { Otter } from '@/kits/pet-otter-kit';
import {
  CovePeek, LowTideSheet, PawHold, RhythmString, ShareDial, TidePoolMeter, TodayList, WarmthMeter, completeCareItem, joinCareItem,
  logCare, saveCareItem, setCareShare, setLowTide, setSky, useCareItems, useCareRange, useCareToast, useCoveSettings, useCoveTotals, useGlints, usePearlHalf,
  usePartnerInCove, useTides, useToday, useWhereabouts,
} from '..';
import type { Bead, CareItem, CareKind, CareResult, ShareLevel, TidePoolView, TodayRow } from '..';
import { addDays } from '../logic/dates';
import { CareToastView } from '../ui/CareToast';
import { LowTideForm } from '../ui/LowTideSheet';
import { PawPadArt } from '../ui/PawHold';
import { RhythmStringView } from '../ui/RhythmString';
import { ShareDialView } from '../ui/ShareDial';
import { TidePoolMeterView } from '../ui/TidePoolMeter';
import { TodayRowView } from '../ui/TodayList';
import { WarmthMeterView } from '../ui/WarmthMeter';

const query = new URLSearchParams(location.search);
const theme = query.get('theme');
if (theme) document.documentElement.dataset.theme = theme;
const none = (): void => undefined;
const TODAY = '2026-03-10';

// ---- looks -----------------------------------------------------------------------------------------------------

const result = (over: Partial<CareResult> = {}, entry: Partial<CareResult['entry']> = {}): CareResult => ({
  entry: { id: 'demo-1', by: 'a', kind: 'goal', source: 'pet-goals', at: 0, day: TODAY, warmth: 5, share: 'me', ...entry },
  warmthGained: 5, warmthNow: 45, overflow: 0, shells: 2, pearls: 0, bondXp: 5, firstOfDay: false, pearlHalf: 'none',
  tidePool: { drops: 1, level: 8 }, ripplesDone: [], gentle: false, undoUntil: 1, ...over,
});
const item = (over: Partial<CareItem>): CareItem => ({
  id: 'i', owner: 'a', mode: 'mine', module: 'pet-goals', title: 'Stretch for a minute', icon: '🤸', kind: 'goal',
  schedule: { kind: 'daily' }, share: 'me', createdAt: 0, ...over,
});
const row = (over: Partial<TodayRow>, i: Partial<CareItem> = {}): TodayRow => ({ item: item(i), done: 0, target: 1, lane: 'me', due: true, ...over });
const ROWS: TodayRow[] = [
  row({}, { id: '1', title: 'Drink some water', icon: '🥛', tiny: 'One good gulp', anchor: 'after the kettle clicks', schedule: { kind: 'daily', perDay: 3 } }),
  row({}, { id: '2', title: 'Slow breathing', icon: '💨', launch: '/f/pet-breath' }),
  row({ lane: 'us', awaitingMyPaw: { entryId: 'x' } }, { id: '3', title: 'Walk around the block', icon: '🌿', owner: 'raft', mode: 'side-by-side' }),
  row({ due: false, target: 0 }, { id: '4', title: 'Water the fern', icon: '🪴', schedule: { kind: 'anytime' } }),
  row({ due: false, done: 1 }, { id: '5', title: 'Lay out tomorrow’s clothes', icon: '🧦' }),
  row({ lane: 'us', due: false, done: 1, partnerDone: true }, { id: '6', title: 'Say one real thank-you before dinner', icon: '💛', owner: 'raft', mode: 'parallel' }),
];
ROWS[0].done = 1; ROWS[0].target = 3;
const pool = (level: number, reached: 0 | 1 | 2 | 3, sparkle = 0): TidePoolView => ({ week: '2026-W11', level, tiers: [10, 25, 45], reached, carried: 2, sparkle });
const beads = (pattern: string): Bead[] => [...pattern].map((c, i) => ({ day: addDays(TODAY, i - pattern.length + 1), state: c === 'd' ? 'done' : c === 't' ? 'tiny' : c === 'r' ? 'rest' : 'open' }));
const OTTER_A = { fur: '#8A5A3B', pad: '#EBCFA8' };
const OTTER_B = { fur: '#56667A', pad: '#D7DDE4' };

function Looks(): ReactNode {
  const [level, setLevel] = useState<ShareLevel>('sky');
  const face = <Otter size={56} pose="float" animate={false} label="Miso" />;
  return (
    <>
      <Section title="Care toasts">
        <div className="space-y-3">
          <CareToastView result={result()} otterName="Miso" avatar={face} onUndo={none} />
          <CareToastView result={result({ pearlHalf: 'completed', pearls: 1, warmthGained: 15, overflow: 6 })} otterName="Miso" avatar={face} onUndo={none} />
          <CareToastView result={result({ tidePool: { drops: 1, level: 25, tierReached: 2 }, shells: 22, stageUp: 'raftmate' })} otterName="Miso" avatar={face} />
          <CareToastView result={result({ gentle: true, warmthGained: 7, cheer: { from: 'b', text: 'Look at you go.' } })} otterName="Miso" avatar={face} cheerFrom="Pip’s human" onUndo={none} />
        </div>
      </Section>
      <Section title="Today rows">
        <Card padded={false} className="@container"><ul>{ROWS.map((r) => (
          <TodayRowView key={r.item.id} row={r} me="a" partnerName="Sam" onTick={none} onOpen={none} onUndo={['1', '5', '6'].includes(r.item.id) ? none : undefined}
            doers={r.lane === 'us' && r.done > 0 && <span className="mt-1 flex -space-x-1.5 pl-0.5">{[OTTER_A, OTTER_B].map((o) => <span key={o.fur} className="size-6 rounded-full border-2 border-surface" style={{ background: o.fur }} />)}</span>} />
        ))}</ul></Card>
      </Section>
      <Section title="Warmth">
        <div className="flex flex-wrap items-center gap-6"><WarmthMeterView now={12} /><WarmthMeterView now={48} gentle /><WarmthMeterView now={90} /><WarmthMeterView now={64} compact /></div>
      </Section>
      <Section title="Tide Pool">
        <div className="space-y-3">
          <TidePoolMeterView view={{ ...pool(31, 2, 0.6), split: { mine: 14, theirs: 15 } }} colors={{ mine: '#D9694F', theirs: '#3E8E8B' }} />
          <TidePoolMeterView view={pool(1, 0)} />
          <TidePoolMeterView view={pool(1, 0)} compact />
          <TidePoolMeterView view={pool(4, 0)} />
          <TidePoolMeterView view={pool(50, 3, 1)} compact />
        </div>
      </Section>
      <Section title="Rhythm">
        <div className="space-y-3">
          <RhythmStringView beads={beads('dd.dtd.rrddd.d')} label="steady" showLabel />
          <RhythmStringView beads={beads('.......t.d..dd')} label="finding its feet" size="sm" showLabel />
        </div>
      </Section>
      <Section title="Who sees this">
        <div className="space-y-5">
          <ShareDialView value={level} onChange={setLevel} category="journal" partnerName="Sam" usual="me" onMakeUsual={none} />
          <ShareDialView value="full" onChange={none} category="goals" allow={['me', 'full']} compact usual="full" onMakeUsual={none} />
        </div>
      </Section>
      <Section title="Paw pads">
        <div className="flex flex-wrap justify-around gap-4">
          <PawPadArt size={132} progress={0} mine={OTTER_A} theirs={OTTER_B} />
          <PawPadArt size={132} progress={0.62} both second mine={OTTER_A} theirs={OTTER_B} />
        </div>
      </Section>
      <Section title="Low Tide">
        <LowTideForm view={{ on: false, visibleToPartner: false }} today={TODAY} partnerName="Sam" onSave={none} />
      </Section>
    </>
  );
}

// ---- live ------------------------------------------------------------------------------------------------------

const KINDS: CareKind[] = ['breath', 'gratitude', 'movement', 'focus'];

function Live(): ReactNode {
  const { me, partner } = useSession();
  const { toastNode, show } = useCareToast();
  const [sheet, setSheet] = useState(false);
  const [last, setLast] = useState<CareResult | null>(null);
  const [raft, setRaft] = useState('');
  const [note, setNote] = useState('');
  const items = useCareItems();
  const today = day.today();
  const range = useCareRange(today, today);
  const rows = useToday();
  const glints = useGlints();
  const half = usePearlHalf();
  const tides = useTides();
  const totals = useCoveTotals();
  const [cove, saveCove] = useCoveSettings();
  const [mirrored] = useSpaceSetting<string>('pet.pearlSpending', 'open');
  const theirs = useWhereabouts(partner?.id ?? '');
  const place = usePresence().at;
  const both = usePartnerInCove();
  const wallet = useWallet();
  const run = (task: Promise<unknown>): void => { task.catch((e: unknown) => setNote(e instanceof Error ? `${e.name}: ${e.message}` : String(e))); };
  const log = (kind: CareKind, share?: ShareLevel): void => run(logCare({ kind, source: 'pet-calm', share, label: `Demo ${kind}`, minutes: 3 }).then((r) => { setLast(r); show(r); }));
  const mine = range.filter((e) => e.by === me?.id);
  return (
    <>
      <Section title="On the home screen"><CovePeek variant="card" onOpen={none} /></Section>
      <Section title="Care log">
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => <Button key={k} size="sm" variant="secondary" onClick={() => log(k)}>{`Log ${k}`}</Button>)}
          <Button size="sm" variant="secondary" onClick={() => log('reflection', 'full')}>Log shown</Button>
          <Button size="sm" variant="secondary" onClick={() => log('reflection', 'sky')}>Log sky</Button>
          <Button size="sm" variant="ghost" disabled={!mine.some((e) => e.share === 'full')} onClick={() => run(setCareShare(mine.filter((e) => e.share === 'full').at(-1)?.id ?? '', 'me'))}>Hide shown</Button>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 text-sm text-ink-2" data-testid="facts">
          <dt>Half</dt><dd data-testid="half">{half.waiting ?? 'none'}</dd>
          <dt>Pearls made</dt><dd data-testid="pearls">{totals.pearlsFromHalves}</dd>
          <dt>Nights</dt><dd data-testid="nights">{totals.nightsRafted}</dd>
          <dt>Tide days</dt><dd data-testid="tides">{tides.mine}</dd>
          <dt>Visible today</dt><dd data-testid="range">{range.map((e) => e.label ?? e.kind).join(', ') || 'nothing'}</dd>
          <dt>Glints</dt><dd data-testid="glints">{glints.length}</dd>
          <dt>Their otter</dt><dd data-testid="theirs">{theirs.state}</dd>
          <dt>Their place</dt><dd data-testid="place">{place ?? 'not said'}</dd>
          <dt>In the Cove</dt><dd data-testid="both">{both ? 'both' : 'only me'}</dd>
          <dt>Purse</dt><dd data-testid="purse">{`${wallet.shells} Shells, ${wallet.xp} XP`}</dd>
          <dt>Tended</dt><dd data-testid="tended">{rows.filter((r) => r.done > 0).map((r) => r.item.title).join(', ') || 'nothing'}</dd>
          <dt>Last</dt><dd data-testid="last">{last ? `${last.pearlHalf}, ${last.warmthGained} Warmth, ${last.pearls} Pearls` : 'nothing'}</dd>
          <dt>Pearl mode</dt><dd data-testid="mode">{cove.pearlSpending}, mirrored {mirrored}</dd>
          <dt>Raft</dt><dd data-testid="raft">{raft || 'open'}</dd>
        </dl>
        {note && <p role="alert" className="text-sm text-bad">{note}</p>}
      </Section>
      <Section title="List">
        <div className="mb-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => run(saveCareItem({ owner: me?.id ?? '', mode: 'mine', module: 'pet-goals', title: 'Stretch', icon: '🤸', tiny: 'One reach', kind: 'goal', schedule: { kind: 'daily' }, share: 'me' }))}>Add mine</Button>
          <Button size="sm" variant="secondary" onClick={() => run(saveCareItem({ owner: 'raft', mode: 'parallel', module: 'pet-holdfasts', title: 'Walk', icon: '🌿', kind: 'goal', schedule: { kind: 'daily' }, share: 'full' }))}>Add ours</Button>
          <Button size="sm" variant="ghost" disabled={!items.some((i) => i.owner === 'raft')} onClick={() => run(joinCareItem(items.find((i) => i.owner === 'raft')?.id ?? ''))}>Join ours</Button>
          <Button size="sm" variant="ghost" disabled={!items.length} onClick={() => run(completeCareItem(items[0].id))}>Tick first</Button>
        </div>
        <TodayList showLanes onResult={(r) => { setLast(r); show(r); }} />
        {items[0] && <div className="mt-3"><RhythmString itemId={items[0].id} showLabel /></div>}
      </Section>
      <Section title="Raft Up"><PawHold onComplete={(r) => setRaft(`${r.state}${r.pearl ? ', with a Pearl' : ''}`)} /></Section>
      <Section title="Pool and Warmth"><TidePoolMeter /><div className="mt-3"><WarmthMeter /></div></Section>
      <Section title="Rest and sharing">
        <div className="mb-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setSheet(true)}>Low Tide</Button>
          <Button size="sm" variant="secondary" onClick={() => run(setLowTide({ on: true, visibleToPartner: true, wish: 'space' }))}>Rest, shown</Button>
          <Button size="sm" variant="secondary" onClick={() => run(setSky('foggy'))}>Foggy sky</Button>
          <Button size="sm" variant="secondary" onClick={() => run(saveCove({ myPearlVote: 'ask-first' }))}>Ask first</Button>
          <Button size="sm" variant="secondary" onClick={() => run(saveCove({ myPearlVote: 'open' }))}>Open</Button>
        </div>
        <LiveDial />
      </Section>
      <Section title="On the Float"><CovePeek variant="hero" /></Section>
      <LowTideSheet open={sheet} onClose={() => setSheet(false)} />
      {toastNode}
    </>
  );
}
function LiveDial(): ReactNode {
  const [level, setLevel] = useState<ShareLevel>('me');
  return <ShareDial value={level} onChange={setLevel} category="journal" />;
}

function Demo(): ReactNode {
  const { status } = useSession();
  const view = query.get('view');
  return (
    <main className="mx-auto max-w-md px-4 pt-6 pb-24">
      <h1 className="mb-4 text-3xl">Cove Engine</h1>
      {view !== 'looks' && status === 'ready' && <Live />}
      {view !== 'live' && <Looks />}
      <UiRoot />
    </main>
  );
}
createRoot(document.getElementById('root') as HTMLElement).render(<StrictMode><Demo /></StrictMode>);
