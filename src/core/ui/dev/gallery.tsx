// The UI kit gallery: every component in realistic compositions. Standalone, no session.
// Open /src/core/ui/dev/gallery.html — ?theme=dark|light, and a page in the hash: #kit #actions #inputs …
import { StrictMode, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles.css';
import { Bell, CalendarHeart, CircleHelp, Moon, Pencil, Plus, Search, Send, Share2, Sun, Trash2, Undo2 } from 'lucide-react';
import { go, useNav } from '@/core/nav';
import {
  Avatar, AvatarPair, Badge, Button, Card, Checkbox, Chip, ChipGroup, Countdown, Currency, Dialog, Divider, EmojiPicker, EmptyState,
  Fab, IconButton, ListRow, MEMBER_COLORS, Menu, OTTER_COSMETICS, OTTER_EYES, OTTER_FURS, OTTER_MOODS, OtterAvatar, PartnerGate, ProgressBar,
  ProgressRing, Row, Screen, Section, SegmentedControl, Select, Sheet, Skeleton, Slider, Spinner, Stack, Stepper, Switch, TabPanel, Tabs,
  TextArea, TextField, TimeAgo, UiRoot, WaitingForPartner, confirmDialog, formatDay, promptDialog, toast, type Tone,
} from '../index';
import { juniper, longName, wren } from './mock';

const PAGES = ['kit', 'actions', 'inputs', 'overlays', 'people', 'otters', 'feedback', 'tokens', 'list', 'detail', 'game', 'waiting', 'empty', 'chat'] as const;
type Page = (typeof PAGES)[number];
const HOUR = 3_600_000;
const start = Date.now();

function readPage(): Page {
  const h = window.location.hash.slice(1);
  return (PAGES as readonly string[]).includes(h) ? (h as Page) : 'kit';
}

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  return <IconButton label={dark ? 'Use the day theme' : 'Use the night theme'} icon={dark ? Sun : Moon} onClick={() => setDark(!dark)} />;
}

/* ------------------------------------------------ Component pages ------------------------------------------------ */

function KitPage() {
  const [done, setDone] = useState([true, false, false]);
  return (
    <>
      <Card tone="together" padded="lg">
        <Row gap={4} align="center" wrap>
          <AvatarPair members={[juniper, wren]} size={64} moods={['happy', 'love']} />
          <div className="min-w-0 flex-1 basis-40">
            <h2 className="text-xl">Friday, just us two</h2>
            <p className="mt-1 text-sm text-ink-2">Ramen first, then the late film. Wren has the tickets.</p>
          </div>
        </Row>
        <Row className="mt-4" gap={2}>
          <Button size="sm" onClick={() => toast('On the calendar', { tone: 'good' })}>I am in</Button>
          <Button size="sm" variant="ghost">Another day</Button>
        </Row>
      </Card>
      <Section title="Today" action={<Badge tone="good">{done.filter(Boolean).length} of 3 done</Badge>}>
        <Card>
          <Stack gap={1}>
            {['Ten slow breaths', 'Water the basil', 'Walk to the harbour'].map((t, i) => (
              <Checkbox key={t} label={t} value={done[i]} strike onChange={(v) => setDone(done.map((d, j) => (j === i ? v : d)))} />
            ))}
          </Stack>
        </Card>
      </Section>
      <Section title="Your move" action={<Button size="sm" variant="ghost">See all</Button>}>
        <Card padded={false}>
          <ListRow leading={<Avatar member={wren} size={40} presence="online" />} title="Four in a Row" subtitle="Wren blocked your diagonal" trailing={<Badge tone="accent" variant="solid">Your turn</Badge>} onClick={() => undefined} />
          <ListRow leading="🔤" title="A word game with an unreasonably long name in it" subtitle="Waiting for Wren, who is thinking about it very hard" onClick={() => undefined} />
          <ListRow leading="🎲" title="Yacht dice" subtitle="Round 7" trailing="2 h" onClick={() => undefined} />
        </Card>
      </Section>
      <Section title="Shared purse">
        <Card>
          <Row justify="between" wrap>
            <Row gap={4} wrap>
              <Currency kind="shells" amount={1284} size="lg" />
              <Currency kind="pearls" amount={17} size="lg" />
            </Row>
            <Badge tone="pearl">Bond 6</Badge>
          </Row>
          <ProgressBar className="mt-3" tone="pearl" label="Bond level" value={340} max={500} showValue="340 of 500" />
        </Card>
      </Section>
    </>
  );
}

function ActionsPage() {
  const [seg, setSeg] = useState('Versus');
  const [chips, setChips] = useState<string[]>(['Outdoors']);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Section title="Buttons">
        <Row wrap gap={3}>
          <Button>Save plan</Button>
          <Button variant="accent" icon="💌">Send love</Button>
          <Button variant="secondary">Not now</Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="danger" icon={Trash2}>Delete</Button>
        </Row>
        <Row wrap gap={3}>
          <Button size="lg" icon={Plus}>Start a voyage</Button>
          <Button size="sm">Small</Button>
          <Button size="sm" variant="secondary">Small</Button>
        </Row>
        <Button block loading={busy} onClick={() => { setBusy(true); setTimeout(() => setBusy(false), 1500); }}>Load for a moment</Button>
        <Row gap={3} wrap>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
          <Button variant="secondary" disabled>Disabled</Button>
        </Row>
      </Section>
      <Section title="Icon buttons">
        <Row wrap gap={2}>
          <IconButton label="Search" icon={Search} />
          <IconButton label="Inbox" icon={Bell} badge={3} />
          <IconButton label="Ideas" icon={CalendarHeart} badge />
          <IconButton label="Share" icon={Share2} variant="soft" />
          <IconButton label="Edit" icon={Pencil} variant="tone" />
          <IconButton label="Send" icon={Send} variant="solid" />
          <IconButton label="Undo" icon={Undo2} variant="soft" size="sm" />
          <IconButton label="Undo" icon={Undo2} disabled variant="soft" />
        </Row>
      </Section>
      <Section title="Pick one">
        <SegmentedControl label="Mode" options={['Co-op', 'Versus', 'Solo']} value={seg} onChange={setSeg} />
        <SegmentedControl label="Level" size="sm" block={false} options={['Easy', 'Medium', 'Hard']} value="Easy" onChange={() => undefined} />
      </Section>
      <Section title="Chips">
        <Row wrap gap={2}>
          {['Outdoors', 'Cheap', 'Rainy day', 'Under an hour'].map((c) => (
            <Chip key={c} selected={chips.includes(c)} onClick={() => setChips(chips.includes(c) ? chips.filter((x) => x !== c) : [...chips, c])}>{c}</Chip>
          ))}
          <Chip icon="🥾" onRemove={() => undefined} removeLabel="Remove hiking">Hiking</Chip>
          <Chip size="sm" tone="good">Plain tag</Chip>
          <Chip onClick={() => undefined} disabled>Off</Chip>
        </Row>
      </Section>
      <Fab label="Add" icon={Plus} onClick={() => toast('Added')} />
    </>
  );
}

function InputsPage() {
  const [name, setName] = useState('Picnic at the point');
  const [note, setNote] = useState('Bring the blue blanket. The other one still smells of smoke, and we both know why.');
  const [q, setQ] = useState('basil');
  const [repeat, setRepeat] = useState('');
  const [on, setOn] = useState(true);
  const [off, setOff] = useState(false);
  const [tick, setTick] = useState(false);
  const [energy, setEnergy] = useState(7);
  const [rounds, setRounds] = useState(3);
  const [mood, setMood] = useState('Cosy');
  const [needs, setNeeds] = useState<string[]>(['Quiet']);
  const [emoji, setEmoji] = useState('🦦');
  return (
    <>
      <Section title="Words">
        <TextField label="Plan name" value={name} onChange={setName} maxLength={40} showCount hint="Shows on both phones." />
        <TextField label="Search" hideLabel placeholder="Search lists" leading={Search} clearable value={q} onChange={setQ} />
        <TextField label="Budget" optional leading="$" inputMode="decimal" trailing="each" value="" onChange={() => undefined} placeholder="25" />
        <TextField label="Invite code" value="K7QM-2X" onChange={() => undefined} error="That code is too short. It has 8 characters." />
        <TextField label="Locked" value="Only Wren can edit this" onChange={() => undefined} disabled />
        <TextArea label="Notes" value={note} onChange={setNote} maxLength={280} showCount />
        <Select label="Repeat" options={[{ value: 'day', label: 'Every day' }, { value: 'week', label: 'Every week' }]} value={repeat} onChange={setRepeat} />
      </Section>
      <Section title="Switches and ticks">
        <Card>
          <Switch label="Sounds" description="Splashes, pops and the odd squeak." value={on} onChange={setOn} />
          <Switch label="Quiet hours" leading="🌙" value={off} onChange={setOff} />
          <Switch label="Needs both of you" value={false} disabled onChange={() => undefined} />
          <Divider className="my-2" />
          <Checkbox label="Pack the good snacks" value={tick} onChange={setTick} />
          <Checkbox label="Everything" indeterminate value={false} onChange={() => undefined} description="2 of 5 ticked" />
        </Card>
      </Section>
      <Section title="Amounts">
        <Slider label="Energy" min={1} max={10} value={energy} onChange={setEnergy} ends={['Sleepy', 'Zoomy']} />
        <Stepper label="Rounds" value={rounds} min={1} max={9} onChange={setRounds} />
      </Section>
      <Section title="Choices">
        <ChipGroup label="Mood" options={['Cosy', 'Silly', 'Adventurous', 'Tired but willing']} value={mood} onChange={setMood} />
        <ChipGroup label="Right now I need" multiple options={['Quiet', 'A hug', 'Snacks', 'Company']} value={needs} onChange={setNeeds} />
        <EmojiPicker label="Icon" value={emoji} onChange={setEmoji} />
      </Section>
    </>
  );
}

function OverlaysPage() {
  const [sheet, setSheet] = useState(false);
  const [tall, setTall] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [answer, setAnswer] = useState('none yet');
  const [sort, setSort] = useState('Newest');
  return (
    <>
      <Section title="Sheets">
        <Row wrap gap={3}>
          <Button onClick={() => setSheet(true)}>New plan</Button>
          <Button variant="secondary" onClick={() => setTall(true)}>Long sheet</Button>
        </Row>
      </Section>
      <Section title="Dialogs" description={`Last answer: ${answer}`}>
        <Row wrap gap={3}>
          <Button variant="secondary" onClick={() => setDialog(true)}>Level up</Button>
          <Button variant="secondary" onClick={async () => setAnswer(String(await confirmDialog({ title: 'Delete this list?', body: 'It goes from both phones. The 12 items on it go too.', confirmLabel: 'Delete list', danger: true })))}>Confirm</Button>
          <Button variant="secondary" onClick={async () => setAnswer(String(await promptDialog({ title: 'Name your Raft', body: 'You can change it whenever you like.', placeholder: 'The Slow Drifters', maxLength: 24 })))}>Prompt</Button>
          <Menu label="Sort" items={['Newest', 'Oldest', 'By name'].map((s) => ({ label: s, checked: s === sort, onSelect: () => setSort(s) }))} trigger={(p) => <Button {...p} variant="secondary">Sort: {sort}</Button>} />
        </Row>
      </Section>
      <Section title="Toasts">
        <Row wrap gap={3}>
          <Button variant="secondary" onClick={() => toast('Saved to both phones')}>Plain</Button>
          <Button variant="secondary" onClick={() => toast('Oat milk ticked off', { tone: 'good', action: { label: 'Undo', onClick: () => toast('Put back') } })}>With undo</Button>
          <Button variant="secondary" onClick={() => toast('That change could not be saved, so it was undone. Try it again in a moment.', { tone: 'bad' })}>Trouble</Button>
        </Row>
      </Section>
      <Section title="Going places">
        <Button variant="secondary" onClick={() => go('/gallery-demo')}>Open a demo screen</Button>
      </Section>
      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="New plan"
        description="It lands on both calendars."
        footer={<Button block disabled={!name.trim()} onClick={() => { setSheet(false); toast('Plan saved', { tone: 'good' }); }}>Save plan</Button>}
      >
        <Stack gap={4}>
          <TextField label="What" value={name} onChange={setName} placeholder="Tide pools at dawn" />
          <TextArea label="Notes" optional value={notes} onChange={setNotes} />
          <Switch label="Remind us both" value onChange={() => undefined} />
        </Stack>
      </Sheet>
      <Sheet open={tall} onClose={() => setTall(false)} title="Pick a harbour" padded={false}>
        {Array.from({ length: 24 }, (_, i) => <ListRow key={i} leading="⚓" title={`Harbour ${i + 1}`} subtitle="Sheltered from the west" onClick={() => setTall(false)} />)}
      </Sheet>
      <Dialog open={dialog} onClose={() => setDialog(false)} icon="🐚" tone="shell" title="Bond level 7" body="Two more hats washed up at the market." actions={<Button onClick={() => setDialog(false)}>Lovely</Button>} />
    </>
  );
}

function PeoplePage() {
  return (
    <>
      <Section title="Avatars">
        <Row wrap gap={3}>
          {[24, 32, 40, 56, 72].map((s) => <Avatar key={s} member={juniper} size={s} />)}
          <Avatar member={wren} size={56} presence="online" mood="happy" />
          <Avatar member={wren} size={56} presence="offline" mood="sleepy" />
          <Avatar member={null} size={56} />
          <Avatar member={longName} size={56} />
        </Row>
        <Row gap={5} wrap>
          <AvatarPair members={[juniper, wren]} size={32} />
          <AvatarPair members={[juniper, wren]} size={56} />
          <AvatarPair members={[juniper, null]} size={56} />
        </Row>
      </Section>
      <Section title="Waiting">
        <WaitingForPartner partner={wren} onNudge={() => new Promise((r) => setTimeout(r, 600))} action={<Button variant="ghost">Play the otter instead</Button>} />
        <WaitingForPartner partner={longName} compact onNudge={() => undefined} body="Their move since this morning." />
      </Section>
      <Section title="Before pairing">
        <PartnerGate partner={null} onInvite={() => toast('Opens the invite screen')} />
        <PartnerGate partner={null} compact onInvite={() => undefined} />
      </Section>
    </>
  );
}

function OttersPage() {
  const base = OTTER_FURS[0];
  const grid = 'grid grid-cols-4 gap-x-2 gap-y-3 text-center text-xs font-semibold text-ink-2';
  const cell = (key: string, label: string, node: ReactNode) => (
    <div key={key} className="grid justify-items-center gap-1 pt-1">{node}{label}</div>
  );
  return (
    <>
      <div className="grid place-items-center pt-4"><OtterAvatar look={{ ...OTTER_FURS[2], hat: 'straw', accessory: 'shades', held: 'mug' }} size={220} title="An otter on holiday" /></div>
      <Section title="Moods"><div className={grid}>{OTTER_MOODS.map((m) => cell(m, m, <OtterAvatar look={base} mood={m} size={68} />))}</div></Section>
      <Section title="Eyes"><div className={grid}>{OTTER_EYES.map((e, i) => cell(e.id, e.name, <OtterAvatar look={{ ...OTTER_FURS[i + 4], eyes: e.id }} size={68} />))}</div></Section>
      <Section title="Fur"><div className={grid}>{OTTER_FURS.map((f) => cell(f.id, f.name, <OtterAvatar look={f} size={68} />))}</div></Section>
      {(['hat', 'accessory', 'held', 'pattern'] as const).map((slot, s) => (
        <Section key={slot} title={{ hat: 'Hats', accessory: 'Accessories', held: 'Held', pattern: 'Markings' }[slot]}>
          <div className={grid}>{OTTER_COSMETICS[slot].map((c, i) => cell(c.id, c.name, <OtterAvatar look={{ ...OTTER_FURS[(i * 5 + s) % 12], [slot]: c.id }} size={68} />))}</div>
        </Section>
      ))}
      <Section title="Sizes"><Row gap={3} align="end">{[24, 32, 40, 56, 96].map((s) => <OtterAvatar key={s} look={juniper.otter} size={s} mood="happy" />)}</Row></Section>
      <Section title="Member colours"><Row wrap gap={2}>{MEMBER_COLORS.map((c) => <Avatar key={c.id} member={{ ...wren, name: c.name, color: c.color }} size={52} />)}</Row></Section>
    </>
  );
}

function FeedbackPage() {
  return (
    <>
      <Section title="Badges">
        <Row wrap gap={2}>
          <Badge>New</Badge>
          <Badge tone="good" icon="✓">Done</Badge>
          <Badge tone="warn">Due today</Badge>
          <Badge tone="bad" variant="outline">Lost</Badge>
          <Badge count={4} variant="solid" tone="accent" label="4 unread" />
          <Badge count={140} variant="solid" />
          <Badge dot tone="accent" label="Something new" />
        </Row>
      </Section>
      <Section title="Progress">
        <ProgressBar label="Packing" value={3} max={10} showValue="3 of 10" />
        <ProgressBar label="Growing" value={0.72} tone="cove" size="lg" showValue />
        <ProgressBar label="Quiet" value={0.04} size="sm" tone="play" />
        <Row gap={4}>
          <ProgressRing label="Week" value={5} max={7}>5</ProgressRing>
          <ProgressRing label="Growth" value={0.4} size={96} tone="cove"><OtterAvatar look={juniper.otter} size={56} /></ProgressRing>
          <ProgressRing label="None yet" value={0} size={40} />
        </Row>
      </Section>
      <Section title="Time">
        <Card>
          <Row justify="between"><span>Game ends in</span><Countdown to={start + 95_000} className="text-xl" /></Row>
          <Row justify="between"><span>Hurry</span><Countdown to={start + 9_000} urgentUnder={10_000} doneLabel="Time" className="text-xl" /></Row>
          <Row justify="between"><span>Anniversary</span><Countdown to={start + 75 * HOUR} format="long" /></Row>
          <Row justify="between"><span>Last seen</span><TimeAgo ts={start - 3 * HOUR} className="text-ink-2" /></Row>
        </Card>
      </Section>
      <Section title="Currency">
        <Row wrap gap={4}>
          <Currency kind="shells" amount={12} />
          <Currency kind="pearls" amount={1} showLabel />
          <Currency kind="shells" amount={5} signed pill />
          <Currency kind="pearls" amount={12500} pill />
          <Currency kind="shells" amount={8} size="sm" pill />
        </Row>
      </Section>
      <Section title="Loading">
        <Row gap={3}><Skeleton variant="circle" width={44} /><div className="flex-1"><Skeleton variant="text" lines={2} /></div><Spinner size={32} /></Row>
        <Skeleton variant="card" />
      </Section>
      <Section title="Nothing here yet">
        <Card><EmptyState compact icon="🫙" title="The memory jar is empty" body="Drop in something small from today." action={<Button size="sm">Add a memory</Button>} /></Card>
      </Section>
    </>
  );
}

const TONES: { tone: Tone; cls: string; soft: string }[] = [
  { tone: 'primary', cls: 'bg-primary text-primary-ink', soft: 'bg-primary-soft text-primary' },
  { tone: 'accent', cls: 'bg-accent text-accent-ink', soft: 'bg-accent-soft text-accent' },
  { tone: 'good', cls: 'bg-good text-good-ink', soft: 'bg-good-soft text-good' },
  { tone: 'warn', cls: 'bg-warn text-warn-ink', soft: 'bg-warn-soft text-warn' },
  { tone: 'bad', cls: 'bg-bad text-bad-ink', soft: 'bg-bad-soft text-bad' },
  { tone: 'shell', cls: 'bg-shell text-shell-ink', soft: 'bg-shell-soft text-shell' },
  { tone: 'pearl', cls: 'bg-pearl text-pearl-ink', soft: 'bg-pearl-soft text-pearl' },
  { tone: 'cove', cls: 'bg-cove text-cove-ink', soft: 'bg-cove-soft text-cove' },
  { tone: 'together', cls: 'bg-together text-together-ink', soft: 'bg-together-soft text-together' },
  { tone: 'play', cls: 'bg-play text-play-ink', soft: 'bg-play-soft text-play' },
  { tone: 'adventure', cls: 'bg-adventure text-adventure-ink', soft: 'bg-adventure-soft text-adventure' },
];

function TokensPage() {
  return (
    <>
      <Section title="Colours">
        <div className="grid gap-2">
          {TONES.map((t) => (
            <div key={t.tone} className="grid grid-cols-2 overflow-hidden rounded-control text-sm font-bold">
              <span className={`${t.cls} px-3 py-2.5`}>{t.tone}</span>
              <span className={`${t.soft} px-3 py-2.5`}>{t.tone} on soft</span>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Text">
        <Card>
          <h1 className="text-3xl">The otters are up early</h1>
          <h2 className="mt-3 text-xl">A smaller heading</h2>
          <p className="mt-2">Body text is Nunito at sixteen pixels, comfortable to read in bed.</p>
          <p className="text-ink-2">Secondary text explains.</p>
          <p className="text-ink-3">Muted text can wait.</p>
          <p className="nums font-display mt-2 text-3xl">1,284 · 0:07</p>
        </Card>
      </Section>
      <Section title="Paper">
        <Card>Raised</Card>
        <Card variant="flat">Flat</Card>
        <Card variant="inset">Inset</Card>
        <Card variant="outline">An open slot</Card>
        <Card tone="play" onClick={() => undefined}>Tinted, and a button</Card>
        <Divider label="Yesterday" />
        <Divider wavy />
      </Section>
    </>
  );
}

const COMPONENT_PAGES: Partial<Record<Page, () => ReactNode>> = {
  kit: KitPage, actions: ActionsPage, inputs: InputsPage, overlays: OverlaysPage, people: PeoplePage, otters: OttersPage, feedback: FeedbackPage, tokens: TokensPage,
};
const PAGE_NAMES: Record<Page, string> = {
  kit: 'At a glance', actions: 'Actions', inputs: 'Inputs', overlays: 'Overlays', people: 'People', otters: 'Otters', feedback: 'Feedback', tokens: 'Tokens',
  list: 'List screen', detail: 'Detail screen', game: 'Game screen', waiting: 'Waiting', empty: 'Empty', chat: 'Chat',
};

/* ------------------------------------------------ Screen recipes ------------------------------------------------ */

function ListScreen({ home }: { home: () => void }) {
  const [tab, setTab] = useState('open');
  const [ticks, setTicks] = useState<number[]>([2]);
  const items = ['Oat milk', 'Limes (the good ones, not the sad ones from the corner shop)', 'Rice', 'Coriander', 'Candles', 'Batteries', 'Dish soap', 'Coffee', 'Bread', 'Something sweet'];
  return (
    <Screen
      title="Groceries"
      subtitle="Shared with Wren"
      back={home}
      tone="together"
      actions={<><IconButton label="Search" icon={Search} /><Menu label="List options" items={[{ label: 'Rename', icon: Pencil, onSelect: () => toast('Renamed') }, { label: 'Share', icon: Share2, onSelect: () => undefined, hint: 'Wren' }, 'divider', { label: 'Delete list', icon: Trash2, danger: true, onSelect: () => void confirmDialog({ title: 'Delete this list?', danger: true, confirmLabel: 'Delete list' }) }]} /></>}
      headerExtra={<Tabs label="Items" idPrefix="g" tabs={[{ value: 'open', label: 'To get', badge: 9 }, { value: 'done', label: 'In the basket' }, { value: 'old', label: 'Usuals' }]} value={tab} onChange={setTab} />}
    >
      <TabPanel idPrefix="g" value={tab}>
        <Card padded={false}>
          {items.map((t, i) => (
            <div key={t} className="border-b border-line px-4 py-1.5 last:border-0">
              <Checkbox label={t} strike value={ticks.includes(i)} onChange={(v) => setTicks(v ? [...ticks, i] : ticks.filter((x) => x !== i))} />
            </div>
          ))}
        </Card>
      </TabPanel>
      <Fab label="Add item" extended icon={Plus} onClick={() => toast('Oat milk added', { tone: 'good' })} />
    </Screen>
  );
}

function DetailScreen({ home }: { home: () => void }) {
  return (
    <Screen title="A weekend by the sea, wherever the train goes" subtitle={formatDay(start + 30 * 24 * HOUR)} back={home} tone="together" actions={<IconButton label="Edit" icon={Pencil} />} footer={<Row gap={3}><Button variant="secondary">Invite</Button><Button className="flex-1">Start packing</Button></Row>}>
      <Card tone="together" padded="lg">
        <Row justify="between" wrap>
          <div><p className="text-sm font-bold text-ink-2">Leaves in</p><Countdown to={start + 75 * HOUR} format="long" className="text-2xl" /></div>
          <OtterAvatar look={{ ...wren.otter, hat: 'straw' }} mood="excited" size={84} />
        </Row>
      </Card>
      <Section title="Packing" action={<Badge>3 of 10</Badge>}><ProgressBar label="Packing" value={3} max={10} /></Section>
      <Section title="Who does what">
        <Card padded={false}>
          <ListRow leading={<Avatar member={juniper} size={40} decorative />} title="Juniper" subtitle="Trains, snacks" />
          <ListRow leading={<Avatar member={wren} size={40} decorative />} title="Wren" subtitle="The place with the round window" trailing={<Badge tone="good">Booked</Badge>} />
        </Card>
      </Section>
      <Section title="Notes"><p className="text-ink-2">Check the tide table before the causeway walk. Last time we ran the final stretch with the sandwiches held over our heads.</p></Section>
    </Screen>
  );
}

function GameScreen({ home }: { home: () => void }) {
  const [cells, setCells] = useState<number[]>([10, 17, 18, 24]);
  return (
    <Screen title="Tidepool" back={home} tone="play" scroll={false} padded={false} actions={<><Currency kind="shells" amount={12} pill size="sm" /><IconButton label="How to play" icon={CircleHelp} /></>} footer={<Row gap={3}><Button variant="secondary" icon={Undo2} onClick={() => setCells(cells.slice(0, -1))} disabled={!cells.length}>Undo</Button><Button className="flex-1">Play move</Button></Row>}>
      <Row justify="between" wrap className="px-4 pt-5">
        <Row gap={2}><Avatar member={juniper} size={44} decorative /><div><p className="text-sm font-bold">Juniper</p><p className="nums font-display text-xl leading-none">14</p></div></Row>
        <Badge tone="play" variant="solid">Your turn</Badge>
        <Row gap={2}><div className="text-right"><p className="text-sm font-bold">Wren</p><p className="nums font-display text-xl leading-none">11</p></div><Avatar member={wren} size={44} decorative presence="online" /></Row>
      </Row>
      <div className="grid min-h-0 flex-1 place-items-center p-4">
        <div className="grid w-full max-w-sm grid-cols-6 gap-1.5 rounded-card bg-surface-2 p-2.5">
          {Array.from({ length: 36 }, (_, i) => (
            <button key={i} type="button" aria-label={`Pool ${i + 1}`} onClick={() => setCells(cells.includes(i) ? cells : [...cells, i])} className="grid aspect-square place-items-center rounded-control bg-surface text-xl shadow-card active:scale-95">
              {cells.includes(i) ? (i % 2 ? '🐚' : '🪨') : ''}
            </button>
          ))}
        </div>
      </div>
    </Screen>
  );
}

function ChatScreen({ home }: { home: () => void }) {
  const [text, setText] = useState('');
  const [log, setLog] = useState([{ me: false, t: 'I found the lighthouse key.' }, { me: true, t: 'In the coat? It was in the coat.' }, { me: false, t: 'It was in the coat.' }]);
  const send = () => {
    if (!text.trim()) return;
    setLog([...log, { me: true, t: text.trim() }]);
    setText('');
  };
  return (
    <Screen title="Wren" subtitle="Here now" back={home} tone="together" footer={<Row gap={2} align="end"><TextArea label="Message" hideLabel placeholder="Message" minRows={1} maxRows={5} value={text} onChange={setText} /><IconButton className="mb-0.5" label="Send" icon={Send} variant="solid" onClick={send} disabled={!text.trim()} /></Row>}>
      <Stack gap={2}>
        <Divider label="Today" />
        {log.map((m, i) => <p key={i} className={`max-w-[80%] rounded-card px-4 py-2.5 ${m.me ? 'self-end bg-tone text-tone-ink' : 'self-start border border-line bg-surface'}`}>{m.t}</p>)}
      </Stack>
    </Screen>
  );
}

function DemoScreen() {
  const nav = useNav();
  const [open, setOpen] = useState(false);
  return (
    <Screen title="Demo screen" subtitle="Real navigation" back={async () => { if (await confirmDialog({ title: 'Leave this screen?', confirmLabel: 'Leave' })) nav.back(); }}>
      <Stack>
        <Button onClick={() => setOpen(true)}>Open sheet</Button>
        <Menu label="More" items={[{ label: 'Go back', onSelect: () => nav.back() }]} />
      </Stack>
      <Sheet open={open} onClose={() => setOpen(false)} title="Finish here?">
        <Button block onClick={() => { setOpen(false); nav.back(); }}>Close and go back</Button>
      </Sheet>
    </Screen>
  );
}

function App() {
  const nav = useNav();
  const [page, setPage] = useState<Page>(readPage);
  useEffect(() => {
    const onHash = () => setPage(readPage());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const open = (p: Page) => {
    window.history.replaceState(window.history.state, '', `#${p}`);
    setPage(p);
  };
  const home = () => open('kit');
  if (nav.full === '/gallery-demo') return <DemoScreen />;
  if (page === 'list') return <ListScreen home={home} />;
  if (page === 'detail') return <DetailScreen home={home} />;
  if (page === 'game') return <GameScreen home={home} />;
  if (page === 'chat') return <ChatScreen home={home} />;
  if (page === 'waiting') return <Screen title="Question of the day" back={home} tone="together"><WaitingForPartner partner={wren} title="Your answer is tucked away" body="Both answers open the moment Wren writes theirs." onNudge={() => undefined} action={<Button variant="ghost">Read older ones</Button>} /></Screen>;
  if (page === 'empty') return <Screen title="Memories" back={home} tone="together"><EmptyState icon={<OtterAvatar look={juniper.otter} mood="happy" size={76} />} title="No memories yet" body="Add a photo or a line about today. Wren sees it too." action={<Button icon={Plus}>Add the first one</Button>} /></Screen>;
  const Current = COMPONENT_PAGES[page] ?? KitPage;
  return (
    <Screen
      title="Otter Half kit"
      subtitle={PAGE_NAMES[page]}
      back={false}
      actions={<ThemeToggle />}
      headerExtra={<Tabs label="Gallery pages" tabs={PAGES.map((p) => ({ value: p, label: PAGE_NAMES[p] }))} value={page} onChange={open} />}
    >
      <Current key={page} />
    </Screen>
  );
}

document.documentElement.dataset.theme = new URLSearchParams(window.location.search).get('theme') === 'dark' ? 'dark' : 'light';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <UiRoot />
  </StrictMode>,
);
