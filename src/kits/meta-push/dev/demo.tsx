// Every state of Tide Signal on a pretend phone; no session, no server, no real question from the browser.
// http://127.0.0.1:5173/src/kits/meta-push/dev/demo.html  (?theme=dark, ?open=<scene> opens a sheet straight away,
// ?text=200 is the page with text at twice the size)
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Badge, Button, Card, Chip, otterLookFrom, Screen, Section, Stack, Switch, UiRoot } from '@/core/ui';
import { decide, buildPush } from '../server';
import type { PushItem, PushNotice, RecipientState } from '../server';
import { DEFAULT_PREFS, route } from '@/core/notify';
import { createPushStore } from '../store';
import { createFakePushPlatform } from '../testing';
import type { FakePlatformOptions } from '../testing';
import type { PushMoment, PushState } from '../types';
import { SignalOtter } from '../ui/lamp';
import type { SignalScene } from '../ui/lamp';
import { ExplainerView } from '../ui/PushExplainerSheet';
import { OfferChipView } from '../ui/PushOfferChip';
import { StateCardView } from '../ui/PushStateCard';

const query = new URLSearchParams(location.search);
document.documentElement.dataset.theme = query.get('theme') ?? 'light';
if (query.has('text')) document.documentElement.style.fontSize = `${Number(query.get('text')) || 100}%`;

interface Scene { id: string; name: string; what: string; moment: PushMoment; partner?: string | null; phone: FakePlatformOptions }
const SCENES: Scene[] = [
  { id: 'yes', name: 'They say yes', what: 'The lamp lights and the sheet closes itself.', moment: 'first-turn', phone: { delayMs: 900 } },
  { id: 'no', name: 'They say no', what: 'The way back, without a second word.', moment: 'first-turn', phone: { delayMs: 900, answer: 'denied' } },
  { id: 'paired', name: 'Just paired', what: 'Opened from onboarding.', moment: 'paired', phone: { delayMs: 900 } },
  { id: 'solo', name: 'Nobody aboard yet', what: 'No partner is named.', moment: 'paired', partner: null, phone: { delayMs: 900 } },
  { id: 'settings', name: 'From the Locker', what: 'Plain heading.', moment: 'settings', phone: { delayMs: 900 } },
  { id: 'almost', name: 'Allowed, server away', what: 'The next health check finishes the job.', moment: 'settings', phone: { delayMs: 900, register: 'offline' } },
  { id: 'offline', name: 'Out of range', what: 'The button waits.', moment: 'settings', phone: { key: 'offline' } },
  { id: 'install', name: 'Browser tab', what: 'Not on the Home Screen yet.', moment: 'settings', phone: { standalone: false } },
  { id: 'unsupported', name: 'No push here', what: 'Old browser, or a server without keys.', moment: 'settings', phone: { key: 'none' } },
];

function SheetScene({ scene, onDone }: { scene: Scene; onDone(s: PushState): void }) {
  const phone = useMemo(() => createFakePushPlatform(scene.phone), [scene]);
  const store = useMemo(() => createPushStore({ ...phone, now: () => Date.now() }), [phone]);
  return (
    <ExplainerView
      moment={scene.moment} onDone={onDone} store={store} platform="ios" look={otterLookFrom('Sam')}
      partner={scene.partner === undefined ? 'Alex' : scene.partner} quietHours={DEFAULT_PREFS.quietHours}
    />
  );
}

/** A phone you can break: every repair of the health check, step by step. */
function LivePhone() {
  const phone = useMemo(() => createFakePushPlatform({ delayMs: 250 }), []);
  const store = useMemo(() => createPushStore({ ...phone, now: () => Date.now() }), [phone]);
  const { state } = useSyncExternalStore(store.subscribe, store.get);
  const [calls, setCalls] = useState('');
  const run = (work: () => Promise<unknown> | void) => async () => {
    phone.calls.length = 0;
    await work();
    setCalls(phone.calls.join(', ') || 'nothing to do');
  };
  useEffect(() => void store.prepare(), [store]);
  return (
    <Card>
      <p className="flex items-center justify-between gap-3">
        <span className="font-bold">State</span>
        <Badge tone={state === 'subscribed' ? 'good' : state === 'lapsed' ? 'warn' : 'neutral'}>{state}</Badge>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip onClick={run(store.ask)}>Ask</Chip>
        <Chip onClick={run(store.disable)}>Turn off</Chip>
        <Chip onClick={run(async () => { phone.loseSubscription(); await store.prepare(); })}>Lose the subscription</Chip>
        <Chip onClick={run(async () => { phone.options.tz = 'America/New_York'; await store.healthCheck(); })}>Fly to New York</Chip>
        <Chip onClick={run(store.healthCheck)}>Health check</Chip>
      </div>
      <p className="mt-3 min-h-10 text-sm text-ink-2">{calls ? `The phone did: ${calls}.` : 'Tap to see what the phone does.'}</p>
    </Card>
  );
}

const CARDS: FakePlatformOptions[] = [
  {}, { permission: 'granted' }, { permission: 'granted', register: 'offline' }, { permission: 'denied' }, { standalone: false }, { key: 'offline' }, { key: 'none' }, { capable: false },
];
function StateCard({ phone: options }: { phone: FakePlatformOptions }) {
  const store = useMemo(() => createPushStore({ ...createFakePushPlatform(options), now: () => Date.now() }), [options]);
  return <StateCardView store={store} platform="ios" onTurnOn={() => void store.ask()} onInstall={() => undefined} />;
}

const NOW = Date.UTC(2026, 11, 23, 14, 0);
const bottle = (over: Partial<PushNotice>): PushNotice => ({ id: 'n1', from: 'a', to: 'b', cls: 'partner', kind: 'note.new', displayTitle: 'Alex left a note', body: 'See you at six', at: NOW, actionable: true, sealed: false, ...over });
const turn = bottle({ id: 'n2', cls: 'turn', kind: 'match.turn', displayTitle: 'Your turn in Sea Battle', body: undefined });
const news = bottle({ id: 'n3', cls: 'app', from: 'b', displayTitle: 'Your week in the Cove', kind: 'report.ready' });
const PUSHES: [string, PushItem][] = [
  ['A note', { type: 'notice', notice: bottle({}) }],
  ['A gift', { type: 'notice', notice: bottle({ sealed: true }) }],
  ['Turns', { type: 'bundle', why: 'turn', notices: [turn, turn] }],
  ['Morning', { type: 'bundle', why: 'morning', notices: [bottle({}), turn, bottle({})] }],
  ['Quiet tide', { type: 'bundle', why: 'quiet', notices: [bottle({}), bottle({})] }],
  ['Daily bottle', { type: 'digest', bottle: [news, news, news] }],
  ['Farewell', { type: 'farewell' }],
];

function LockScreen() {
  const [discreet, setDiscreet] = useState(false);
  return (
    <Stack gap={3}>
      <Switch label="Discreet" description="Nothing about what is inside" value={discreet} onChange={setDiscreet} />
      {PUSHES.map(([name, item]) => {
        const { title, body } = buildPush(item, { origin: 'https://raft.example', badge: 2, discreet, partnerName: 'Alex', sealedLine: () => 'Something bobbed in for you' }).payload.notification;
        return (
          <div key={name}>
            <p className="mb-1 text-sm text-ink-2">{name}</p>
            <Card>
              <p className="font-bold leading-snug">{title}</p>
              {body && <p className="text-[0.95rem] text-ink-2">{body}</p>}
            </Card>
          </div>
        );
      })}
    </Stack>
  );
}

function Verdicts() {
  const base: RecipientState = { present: false, pushAvailable: true, tz: 'Europe/Lisbon', prefs: DEFAULT_PREFS, sentToday: { touch: 0, turn: 0, system: 0 }, lastTurnPushAt: null };
  const night = Date.UTC(2026, 11, 23, 23, 0);
  const rows: [string, PushNotice, RecipientState, number][] = [
    ['A note at two in the afternoon', bottle({}), base, NOW],
    ['The same note at eleven at night', bottle({}), base, night],
    ['A note while the app is open', bottle({}), { ...base, present: true }, NOW],
    ['A third chirp in one day', bottle({ kind: 'touch.chirp' }), { ...base, sentToday: { touch: 2, turn: 0, system: 0 } }, NOW],
    ['A second turn within three hours', turn, { ...base, lastTurnPushAt: NOW - 3_600_000 }, NOW],
  ];
  return (
    <Card>
      <ul className="divide-y divide-line">
        {rows.map(([name, n, r, at]) => {
          const v = decide({ route }, n, r, at);
          return (
            <li key={name} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0 text-[0.95rem]">{name}</span>
              <Badge tone={v.how === 'push-now' ? 'good' : v.how === 'hold-until' ? 'warn' : 'neutral'}>{v.reason}</Badge>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Demo() {
  const [scene, setScene] = useState<Scene | null>(SCENES.find((s) => s.id === query.get('open')) ?? null);
  const [chip, setChip] = useState(query.get('open') === 'chip');
  const [last, setLast] = useState<string>('');
  return (
    <Screen title="Tide Signal" back={false}>
      <Stack gap={6}>
        <Section title="The sheet">
          <Stack gap={2}>
            {SCENES.map((s) => (
              <Card key={s.id}>
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0"><span className="block font-bold">{s.name}</span><span className="block text-sm text-ink-2">{s.what}</span></span>
                  <Button size="sm" variant="secondary" onClick={() => setScene(s)}>Open</Button>
                </div>
              </Card>
            ))}
          </Stack>
          {last && <p className="mt-2 text-sm text-ink-2" role="status">The sheet answered: {last}</p>}
        </Section>
        <Section title="The offer"><Button variant="secondary" onClick={() => setChip(true)}>Show the chip</Button></Section>
        <Section title="The lamp">
          <div className="grid gap-2">
            {(['idle', 'asking', 'on', 'denied'] as SignalScene[]).map((s) => <Card key={s}><SignalOtter look={otterLookFrom('Sam')} scene={s} /></Card>)}
          </div>
        </Section>
        <Section title="In the Locker"><Stack gap={3}>{CARDS.map((o, i) => <StateCard key={i} phone={o} />)}</Stack></Section>
        <Section title="A pretend phone"><LivePhone /></Section>
        <Section title="Does it ring?"><Verdicts /></Section>
        <Section title="On the lock screen"><LockScreen /></Section>
      </Stack>
      {scene && <SheetScene key={scene.id} scene={scene} onDone={(s) => { setScene(null); setLast(s); }} />}
      {chip && (
        <div className="fixed inset-x-0 bottom-4 z-20 flex justify-center px-3">
          <OfferChipView onMore={() => { setChip(false); setScene(SCENES[0]!); }} onLeave={() => setChip(false)} />
        </div>
      )}
      <UiRoot />
    </Screen>
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<Demo />);
import.meta.hot?.dispose(() => root.unmount()); // a hot update runs this file again
