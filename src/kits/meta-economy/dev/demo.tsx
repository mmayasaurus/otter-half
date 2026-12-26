// Tideworks on one page. /src/kits/meta-economy/dev/demo.html
//   ?view=parts   every drawing and sheet with made-up values; needs no session
//   ?view=live    real grants, pairs and purchases on the signed-in Raft (default when there is a session)
//   parts: &sheet=ceremony|ceremony-solo|unlocks|pouch  &lit=<0…100>  &theme=dark
import { StrictMode, useState, type ReactElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useLocation } from 'wouter';
import { useSession } from '@/core/sdk';
import { Button, Card, Screen, Section, Sheet, Stack, UiRoot } from '@/core/ui';
import { BondRing, LevelUpCeremony, PriceTag, RewardChips, UnlockGate, WalletChip, rewards, type LedgerEntry, type RewardReceipt } from '..';
import { LANTERN } from '../config';
import { COLL, RAFT_DOC, now, op, write } from '../store';
import { UNLOCKS } from '../unlocks';
import { RingArt } from '../ui/BondRing';
import { Ceremony } from '../ui/Ceremony';
import { chipsFor } from '../ui/chips';
import { CoastArt } from '../ui/CoastArt';
import { PouchArt } from '../ui/icons';
import { ChipView } from '../ui/RewardChips';
import { UnlockRows } from '../ui/UnlockRows';
import EconomySettings from '../ui/SettingsSection';
import { PouchSheet } from '../ui/purse/PouchSheet';
import PurseScreen from '../ui/purse/PurseScreen';

const params = new URLSearchParams(window.location.search);
const theme = params.get('theme');
if (theme) document.documentElement.dataset.theme = theme;

const M = 'meta-economy-lab';
const Row = ({ children }: { children: ReactNode }): ReactElement => <div className="flex flex-wrap items-center gap-2">{children}</div>;
const receipt = (over: Partial<RewardReceipt>): RewardReceipt => ({ grantId: 'demo', shells: 0, pearls: 0, bondXp: 0, duplicate: false, resting: false, ...over });
const CONTEXT = { introduced: true, solo: false, sayResting: true, day: '2026-12-25' };

const OPEN_POUCH: LedgerEntry = {
  id: 'demo', at: 0, by: 'you', device: '', kind: 'pouch', currency: 'shells', amount: 25, itemRef: '', moduleId: M, giftTo: 'me', note: 'For the good bakery',
  pouch: 'opened', state: 'done', undoUntil: 0,
};

function Parts(): ReactElement {
  const [sheet, setSheet] = useState(params.get('sheet'));
  const [open, setOpen] = useState(false);
  const lit = Number(params.get('lit') ?? 37);
  const chips = [
    receipt({ shells: 10, bondXp: 10 }), receipt({ pearls: 1, bondXp: 20, pair: 'complete' }), receipt({ pair: 'half' }), receipt({ resting: true }),
  ];
  return (
    <Screen title="Tideworks parts" back={false}>
      <Stack gap={5}>
        <Section title="Chips">
          <Card><Stack gap={3}>{chips.map((r, i) => <Row key={i}>{chipsFor(r, CONTEXT).map((c) => <ChipView key={c.kind} chip={c} />)}</Row>)}</Stack></Card>
        </Section>
        <Section title="Bond ring">
          <Card><Row><RingArt size={44} value={0.1} /><RingArt size={44} value={0.4} level={3} /><RingArt size={72} value={0.75} level={12} resting /><RingArt size={96} value={1} level={104} /></Row></Card>
        </Section>
        <Section title="Pouch">
          <Card onClick={() => setOpen((v) => !v)}><Row><PouchArt open={open} /><PouchArt size={56} open={!open} /></Row></Card>
        </Section>
        <Section title={`Coast, ${lit} lit`}>
          <div className="overflow-hidden rounded-card border border-line"><CoastArt lit={lit} name="The Lantern Coast" /></div>
        </Section>
        <Row>
          <Button size="sm" onClick={() => setSheet('ceremony')}>Ceremony</Button>
          <Button size="sm" onClick={() => setSheet('ceremony-solo')}>Two levels</Button>
          <Button size="sm" onClick={() => setSheet('unlocks')}>New things</Button>
        </Row>
        <EconomySettings />
      </Stack>
      {sheet === 'ceremony' && <Ceremony from={4} to={5} shells={100} pearls={5} unlocks={UNLOCKS.filter((d) => d.level === 5)} onDone={() => setSheet(null)} />}
      {sheet === 'ceremony-solo' && <Ceremony from={2} to={7} shells={500} pearls={25} unlocks={UNLOCKS.filter((d) => d.level <= 7)} onDone={() => setSheet(null)} />}
      {sheet === 'pouch' && <PouchSheet entry={OPEN_POUCH} onClose={() => setSheet(null)} />}
      <Sheet open={sheet === 'unlocks'} onClose={() => setSheet(null)} title="New on the Raft" tone="cove"><UnlockRows items={UNLOCKS.slice(0, 3)} onLeave={() => setSheet(null)} /></Sheet>
    </Screen>
  );
}

let made = 0;
const id = (): string => `lab-${Date.now().toString(36)}-${(made += 1)}`;
function Live(): ReactElement {
  const { partner } = useSession();
  const [last, setLast] = useState<RewardReceipt | null>(null);
  const [inline, setInline] = useState(false);
  const [said, setSaid] = useState('');
  const show = (task: Promise<RewardReceipt>): void => void task.then(setLast, (e: unknown) => setSaid(String(e)));
  const tell = (task: Promise<unknown>): void => void task.then((r) => setSaid(JSON.stringify(r)), (e: unknown) => setSaid(String(e)));
  return (
    <Screen title="Tideworks lab" back={false} actions={<><WalletChip currency="shells" /><WalletChip currency="pearls" /></>}>
      <Stack gap={5}>
        <Row><BondRing showLevel /><BondRing size={72} showLevel /><PriceTag currency="shells" amount={40} /><PriceTag currency="pearls" amount={150} /></Row>
        <Section title="Earn">
          <Row>
            <Button size="sm" onClick={() => show(rewards.grant({ key: 'play.finish', moduleId: M, sourceId: id() }))}>Finish a game</Button>
            <Button size="sm" onClick={() => show(rewards.grant({ key: 'care.goal', moduleId: M, sourceId: id() }))}>Goal</Button>
            <Button size="sm" onClick={() => show(rewards.pairHalf({ key: 'pair.play', pairId: 'run-1', moduleId: M }))}>Run together</Button>
            <Button size="sm" onClick={() => show(rewards.pairHalf({ key: 'pair.day', pairId: 'today', moduleId: M }))}>Both days</Button>
            <Button size="sm" variant="secondary" onClick={() => show(rewards.grant({ key: 'milestone.path.headline', moduleId: M, sourceId: id() }))}>40 Bond XP</Button>
            <Button size="sm" variant="secondary" onClick={() => show(rewards.grant({ key: 'milestone.purse.pearls-5', moduleId: M, sourceId: id() }))}>5 Pearls</Button>
            <Button size="sm" variant="secondary" onClick={() => show(rewards.grant({ key: 'milestone.set', moduleId: M, sourceId: id() }))}>120 Shells</Button>
          </Row>
        </Section>
        <Section title="Spend">
          <Row>
            <Button size="sm" onClick={() => tell(rewards.spend({ currency: 'pearls', amount: 25, itemRef: `${M}:arch`, moduleId: M, label: 'driftwood arch' }))}>Buy for 25 Pearls</Button>
            <Button size="sm" onClick={() => tell(rewards.spend({ currency: 'shells', amount: 60, itemRef: `${M}:hammock`, moduleId: M, label: 'kelp hammock' }))}>Buy for 60 Shells</Button>
            <Button size="sm" onClick={() => partner && tell(rewards.spend({ currency: 'shells', amount: 40, itemRef: `${M}:scarf`, moduleId: M, label: 'striped scarf', giftTo: partner.id }))}>Wrap a gift</Button>
            <Button size="sm" variant="secondary" onClick={() => tell(write([op.merge(COLL.unlocks, RAFT_DOC, { [`o_${LANTERN.unlockId}`]: { at: now(), by: 'day' } })]))}>Open the coast</Button>
          </Row>
        </Section>
        <Section title="Last receipt" action={<Button size="sm" variant="ghost" onClick={() => setInline((v) => !v)}>{inline ? 'Inline' : 'Floating'}</Button>}>
          <Card>
            {last && <RewardChips key={`${last.grantId}${String(last.duplicate)}`} receipt={last} anchor={inline ? 'inline' : 'top'} />}
            <pre data-receipt className="whitespace-pre-wrap break-words text-xs text-ink-2">{last ? JSON.stringify(last) : 'Nothing yet'}</pre>
            <pre data-said className="whitespace-pre-wrap break-words text-xs text-ink-2">{said}</pre>
          </Card>
        </Section>
        <UnlockGate id="pet.critter-1"><p>Open</p></UnlockGate>
      </Stack>
    </Screen>
  );
}

function Demo(): ReactElement {
  const { status } = useSession();
  const [path] = useLocation();
  const view = params.get('view') ?? (status === 'ready' ? 'live' : 'parts');
  if (view === 'parts') return <Parts />;
  if (status !== 'ready') return <Screen title="Tideworks lab" back={false}><p>This view needs a signed-in Raft. Add ?view=parts for the rest.</p></Screen>;
  return (
    <>
      {path.startsWith('/purse') ? <PurseScreen /> : <Live />}
      <LevelUpCeremony />
    </>
  );
}

// Vite may run this file again after a neighbour's edit; the page keeps its one root.
const box = document.getElementById('root') as HTMLElement & { demoRoot?: Root };
(box.demoRoot ??= createRoot(box)).render(<StrictMode><Demo /><UiRoot /></StrictMode>);
