// Bottle Post and the Wake on a pretend Raft: no session, no server. Two phones share one fake store; you hold
// Kit's, and the strip at the bottom plays Sam.
// http://127.0.0.1:5173/src/kits/meta-notify/dev/demo.html
//   ?sheet=1|2|3 the states side by side, six phones at a time (1200 by 1620 px)
//   ?theme=dark  ?view=/|/inbox|/wake|/settings/notifications|/stamps  ?raft=empty|solo  ?tide=1  ?toast=<action id>  ?bare=1
import { StrictMode, useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Card, OTTER_FURS, otterLookFrom, Screen, Section, UiRoot } from '@/core/ui';
import { createKit } from '../kit';
import type { Kit } from '../kit';
import type { Person } from '../platform';
import { createFakeRaft } from '../platform.fake';
import type { FakePhone } from '../platform.fake.types';
import { KitProvider } from '../store/KitContext';
import type { FeedPost, NoticeInput, ReactionId } from '../types';
import { BottleArt, PaperBoatArt, QuietArt, ReactionArt, StampArt, StillWaterArt } from '../ui/art';
import { BottleCard } from '../ui/BottleCard';
import { DeliveryStamp } from '../ui/DeliveryStamp';
import { InboxBell } from '../ui/InboxBell';
import { InboxScreen } from '../ui/InboxScreen';
import { NotifyPrefsScreen } from '../ui/NotifyPrefsPanel';
import { QuietTideChip } from '../ui/QuietTide';
import { ToastHost } from '../ui/ToastHost';
import { WaitingTray } from '../ui/WaitingTray';
import { WakeFeed } from '../ui/WakeFeed';
import { WakeScreen } from '../ui/WakeScreen';
import { REACTION_IDS } from '../logic/feed';

const query = new URLSearchParams(location.search);
document.documentElement.dataset.theme = query.get('theme') ?? 'light';
const mode = query.get('raft') ?? 'full';
const bare = query.has('bare');

const KIT: Person = { id: 'kit000000001', name: 'Kit', color: '#2f7f8f', otter: otterLookFrom('Kit') };
const SAM: Person = { id: 'sam000000002', name: 'Sam', color: '#c2553d', otter: { ...otterLookFrom('Sam'), fur: OTTER_FURS[2]!.fur, belly: OTTER_FURS[2]!.belly } };
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.now();

const raft = createFakeRaft({
  members: mode === 'solo' ? [KIT] : [KIT, SAM], startAt: START, createdAt: START - 60 * DAY, realTime: true, path: query.get('view') ?? '/',
  tz: { [KIT.id]: Intl.DateTimeFormat().resolvedOptions().timeZone, [SAM.id]: Intl.DateTimeFormat().resolvedOptions().timeZone },
  icons: { 'word-dive': '🐚', 'us-lists': '📝', 'us-notes': '💌', 'meta-seasons': '🍂', 'pet-voyage': '🗺️', 'us-questions': '🐙', 'arcade-kelp': '🌿' },
  resolver: () => 'full',
});
const mine = createKit(raft.a, { strict: () => true });
const theirs = mode === 'solo' ? null : createKit(raft.b, { strict: () => true });

const notices = {
  turn: { to: 'partner', cls: 'turn', kind: 'match.turn', moduleId: 'word-dive', title: 'Your move in Word Dive', titleMany: '{n} moves in Word Dive', body: 'Kelp went down for 14', link: '/f/word-dive/m1', tag: 'm1', actionable: true },
  question: { to: 'partner', cls: 'turn', kind: 'question.reveal', moduleId: 'us-questions', title: 'Both clamshells are ready to open', link: '/f/us-questions', tag: 'q1', actionable: true },
  gift: { to: 'partner', cls: 'partner', kind: 'gift.arrived', moduleId: 'us-gifts', title: 'Sam left you a striped scarf', body: 'It smells of the sea', link: '/f/us-gifts/1', tag: 'g1', actionable: true },
  note: { to: 'partner', cls: 'partner', kind: 'note.new', moduleId: 'us-notes', title: 'Sam tucked a note in a bottle', link: '/f/us-notes' },
  chirp: { to: 'partner', cls: 'partner', kind: 'touch.chirp', moduleId: 'us-touch', title: 'Sam chirped at you', link: '/f/us-touch' },
  list: { to: 'partner', cls: 'partner', kind: 'list.burst', moduleId: 'us-lists', title: 'Sam added a thing to Groceries', titleMany: 'Sam added {n} things to Groceries', link: '/f/us-lists', tag: 'groceries' },
  frost: { to: 'both', cls: 'app', kind: 'season.beat', moduleId: 'meta-seasons', title: 'First frost reached the Cove', link: '/cove', tag: 'frost' },
  voyage: { to: 'both', cls: 'app', kind: 'voyage.back', moduleId: 'pet-voyage', title: 'Back from the Tall Green with something for you', link: '/cove/voyage', tag: 'voyage' },
  report: { to: 'both', cls: 'app', kind: 'report.ready', moduleId: 'meta-recap', title: "This week's Tide Report is in", link: '/report', tag: 'report', icon: '📜' },
} satisfies Record<string, NoticeInput>;

const moments = {
  dive: { kind: 'match.done', moduleId: 'word-dive', line: '{actors} finished a round of Word Dive', lineMany: '{actors} finished {n} rounds of Word Dive', actors: 'raft', dedupeKey: 'dive' },
  question: { kind: 'question.open', moduleId: 'us-questions', line: "We opened both clamshells on a question", actors: 'raft', weight: 2, link: '/f/us-questions' },
  bond: { kind: 'bond.level', moduleId: 'us-bond', line: 'We reached Bond level 7', actors: 'raft', weight: 3, icon: '🏅', link: '/logbook' },
  list: { kind: 'list.done', moduleId: 'us-lists', line: '{actors} ticked the last thing off a list', actors: [SAM.id], link: '/f/us-lists' },
  paws: { kind: 'touch.hold', moduleId: 'us-touch', line: 'We held paws', actors: 'raft', icon: '🐾' },
  voyage: { kind: 'voyage.back', moduleId: 'pet-voyage', line: '{actors} came back from an expedition with something striped', actors: [KIT.id] },
  lantern: { kind: 'lantern.hung', moduleId: 'rpg-coast', line: '{actors} hung a new lantern on the Lantern Coast', actors: [SAM.id], icon: '🏮' },
  maze: { kind: 'maze.clear', moduleId: 'arcade-kelp', line: 'We cleared the Kelp Maze together', actors: 'raft', weight: 2 },
  days: { kind: 'days.many', moduleId: 'us-bond', line: 'We reached 25 Together Days', actors: 'raft', weight: 3, icon: '🌅' },
} satisfies Record<string, FeedPost>;

async function seed(): Promise<void> {
  if (mode === 'empty') return;
  const ago = async (ms: number, work: () => Promise<unknown>): Promise<void> => {
    raft.setNow(START - ms);
    await work();
  };
  if (!theirs) {
    await ago(HOUR, () => mine.notify.send(notices.frost));
    await ago(HOUR, () => mine.feed.post(moments.voyage));
    raft.setNow(START);
    return;
  }
  const react = async (kit: Kit, line: string, r: ReactionId): Promise<void> => {
    const item = (await kit.feed.range(0, raft.now() + 1)).find((i) => i.displayLine.includes(line));
    if (item) await kit.feed.react(item.id, r);
  };
  for (let d = 34; d > 2; d -= 2) await ago(d * DAY, () => theirs.feed.post(d % 6 === 0 ? moments.maze : d % 4 === 0 ? moments.paws : moments.voyage));
  await ago(9 * DAY, () => theirs.notify.send({ ...notices.note, tag: 'older' }));
  await ago(3 * DAY, () => theirs.notify.send({ ...notices.list, tag: 'chores' }));
  await ago(26 * HOUR, () => theirs.feed.post(moments.days));
  await ago(25 * HOUR, () => mine.feed.post(moments.lantern));
  await ago(25 * HOUR, () => theirs.feed.post(moments.maze));
  await ago(24 * HOUR, () => theirs.notify.send(notices.chirp));
  await ago(3 * 60_000, () => theirs.notify.send(notices.gift));
  await ago(3 * 60_000, () => theirs.notify.send(notices.question));
  await ago(170_000, () => theirs.notify.send(notices.turn));
  for (let i = 0; i < 3; i++) await ago(160_000 - i, () => theirs.notify.send(notices.list));
  await ago(150_000, () => theirs.notify.send(notices.note));
  for (const n of [notices.frost, notices.voyage, notices.report]) await ago(140_000, () => theirs.notify.send(n));
  await ago(130_000, () => theirs.feed.post(moments.bond));
  await ago(129_000, () => theirs.feed.post(moments.list));
  await ago(128_000, () => theirs.feed.post({ ...moments.dive, sourceId: 'a' }));
  await ago(127_000, () => mine.feed.post({ ...moments.dive, sourceId: 'b' }));
  await ago(126_000, () => mine.feed.post(moments.question));
  await react(mine, 'Word Dive', 'proud');
  await react(theirs, 'Word Dive', 'laugh');
  await react(mine, 'last thing', 'heart');
  raft.setNow(START);
}

/** Once, however often React mounts the page. */
let seeded: Promise<void> | null = null;

function Home() {
  return (
    <Screen title="Kit and Sam" back={false} actions={<InboxBell />}>
      <div className="flex flex-col gap-5">
        <div className="empty:hidden"><QuietTideChip /></div>
        <WaitingTray showEmpty />
        <BottleCard />
        <Section title="The Wake"><WakeFeed /></Section>
      </div>
    </Screen>
  );
}

function Stamps() {
  return (
    <Screen title="Drawn in code" back={false}>
      <div className="flex flex-col gap-5">
        <Card>
          <div className="flex flex-col gap-3">
            {(['sending', 'on-raft', 'on-their-device'] as const).map((s) => (
              <div key={s} className="flex items-center gap-5"><StampArt state={s} size={56} className="text-cove" /><DeliveryStamp state={s} /><DeliveryStamp state={s} size="md" label /></div>
            ))}
          </div>
        </Card>
        <Card><div className="flex flex-wrap justify-between gap-3">{REACTION_IDS.map((id) => <ReactionArt key={id} id={id} size={52} />)}</div></Card>
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BottleArt size={84} /><BottleArt size={84} sealed /><PaperBoatArt size={72} /><QuietArt size={56} className="text-cove" /><StillWaterArt size={96} />
          </div>
        </Card>
      </div>
    </Screen>
  );
}

const SCREENS: Record<string, () => React.JSX.Element> = {
  '/': Home, '/inbox': InboxScreen, '/wake': WakeScreen, '/settings/notifications': NotifyPrefsScreen, '/stamps': Stamps,
};

const ACTIONS: Record<string, { label: string; run: () => unknown }> = {
  turn: { label: 'Sam moves', run: () => theirs?.notify.send(notices.turn) },
  gift: { label: 'Gift', run: () => theirs?.notify.send(notices.gift) },
  chirp: { label: 'Chirp', run: () => theirs?.notify.send({ ...notices.chirp, tag: 'chirp' }) },
  mine: { label: 'I move', run: () => mine.notify.resolve('m1') },
  undo: { label: 'Undo toast', run: () => mine.undoToast('Set adrift', () => undefined) },
  many: { label: 'Five at once', run: () => { for (let i = 0; i < 5; i++) void theirs?.notify.send({ ...notices.note, tag: `x${Math.random()}` }); } },
  wake: { label: 'Milestone', run: () => theirs?.feed.post(moments.bond) },
  sea: { label: 'At sea on/off', run: () => raft.a.setOnline(!raft.a.isOnline()) },
};

function usePath(phone: FakePhone): string {
  return useSyncExternalStore((cb) => phone.onPath(cb), () => phone.path());
}

function Demo() {
  const path = usePath(raft.a);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void (seeded ??= seed()).then(() => setReady(true));
  }, []);
  useEffect(() => {
    if (!ready) return;
    if (query.has('tide')) void mine.inbox.setQuietTide(1);
    const act = ACTIONS[query.get('toast') ?? ''];
    // After the runtime has started: what is on the Raft before that is no news.
    const timer = act ? setTimeout(() => void act.run(), 900) : undefined;
    const tap = query.get('tap');
    const finger = tap === null ? undefined : setTimeout(() => {
      const named = [...document.querySelectorAll<HTMLElement>('button')].find((el) => (el.getAttribute('aria-label') ?? el.textContent) === tap);
      (named ?? document.querySelectorAll<HTMLElement>('[role=switch]')[2])?.click();
    }, 900);
    // In a picture the toast stays put, however long the camera takes.
    const freeze = act && query.has('bare') ? setInterval(() => mine.toasts.pause(), 400) : undefined;
    return () => { clearTimeout(timer); clearTimeout(finger); clearInterval(freeze); };
  }, [ready]);
  useEffect(() => mine.runtime.onLocation(), [path]);
  useEffect(() => theirs?.runtime.start(), []);
  if (!ready) return null;
  const View = SCREENS[path.split('?')[0]!] ?? Home;
  return (
    <KitProvider value={mine}>
      <div className="fixed inset-x-0 top-0" style={{ bottom: bare ? 0 : 108 }}><View key={path} /></div>
      <ToastHost />
      {!bare && (
        <div className="fixed inset-x-0 bottom-0 flex h-[108px] flex-wrap content-start gap-1.5 overflow-auto border-t border-line bg-surface-2 p-2">
          {Object.keys(SCREENS).map((to) => <Button key={to} size="sm" variant="secondary" onClick={() => raft.a.go(to)}>{to}</Button>)}
          {Object.values(ACTIONS).map((x) => <Button key={x.label} size="sm" variant="ghost" onClick={() => void x.run()}>{x.label}</Button>)}
        </div>
      )}
    </KitProvider>
  );
}

const WALL = [
  'view=/', 'view=/inbox', 'view=/wake', 'view=/settings/notifications', 'view=/stamps&toast=undo', 'view=/&toast=turn', 'view=/inbox&tide=1&toast=sea',
  'view=/&toast=gift', 'raft=empty&view=/inbox', 'raft=empty&view=/wake', 'raft=empty&view=/&toast=many', 'raft=solo&view=/',
  // At the narrowest width, with things open.
  'w=360&raft=empty&view=/inbox', 'w=360&view=/wake&tap=React', 'w=360&view=/inbox&tap=Quiet tide',
  'w=360&theme=dark&raft=empty&view=/inbox', 'w=360&theme=dark&view=/inbox&tap=More for this bottle', 'w=360&theme=dark&view=/settings/notifications&tap=1',
];
const widthOf = (q: string): number => Number(new URLSearchParams(q).get('w') ?? 390);

function Wall() {
  const theme = query.get('theme') ?? 'light';
  const sheet = Number(query.get('sheet'));
  return (
    <div className="flex flex-wrap gap-2">
      {WALL.slice(sheet * 6 - 6, sheet * 6).map((q) => <iframe key={q} title={q} src={`${location.pathname}?${q}&bare=1&theme=${theme}`} style={{ width: widthOf(q), height: 800, border: 0 }} />)}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode>{query.has('sheet') ? <Wall /> : <><UiRoot /><Demo /></>}</StrictMode>);
