// The kit's own gallery: every place, neighbour, find, fact and story, with no sign-in. Development only.
// http://127.0.0.1:5173/src/kits/pet-world-kit/dev/demo.html?view=stories&theme=dark
// Presets: from (a number), view (places | tides | neighbours | finds | facts | stories | world | sheet), theme, seed, place, still=1,
// hour (dawn | day | dusk | night), left (a find id: every other find of the place has been seen).
import { StrictMode, useMemo, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Card, Chip, Screen, SegmentedControl, Select, Skeleton, Tabs, UiRoot } from '@/core/ui';
import { now } from '@/core/sdk';
import { Otter } from '@/kits/pet-otter-kit';
import { FINN, MAPLE, aboard } from '../fixtures';
import {
  DESTINATIONS, DestinationArt, DiscoveryGlyph, HEDGE_LABELS, HIDDEN_COVES, MoonGlyph, NEIGHBOURS, NeighbourArt, SATCHEL_ITEMS, SEASONS,
  blockerText, composeVoyageStory, coveClock, destination, destinationStatus, discovery, factSourceHint, fillBlank,
  neighbourCue, neighbourLine, opinionLine, otterPicksReply, useWorldPack,
} from '..';
import type { CrewMember, OtterStage, StoryContext, TimeOfDay, VoyageLength, WorldPack } from '..';

const query = new URLSearchParams(window.location.search);
const theme = query.get('theme');
if (theme) document.documentElement.dataset.theme = theme;
const still = query.has('still');
/** ?from=4 leaves out the first four of a long list, for screenshots. */
const from = Number(query.get('from') ?? 0);
const LEFT = query.get('left');

const VIEWS = [
  { value: 'places', label: 'Places' }, { value: 'tides', label: 'Light and tide' }, { value: 'neighbours', label: 'Neighbours' },
  { value: 'finds', label: 'Finds' }, { value: 'facts', label: 'Facts' }, { value: 'stories', label: 'Stories' }, { value: 'world', label: 'World' },
];
const WIDE = 'grid gap-4';

function Frame({ children, label }: { children: ReactNode; label?: string }): ReactElement {
  return <figure className="grid gap-1.5"><div className="overflow-hidden rounded-xl">{children}</div>{label && <figcaption className="text-xs text-ink-2">{label}</figcaption>}</figure>;
}
const FULL = { width: '100%', height: 'auto', display: 'block' } as const;
/** The art takes pixel sizes; this lets a demo tile be as wide as its column. */
function Fluid({ children }: { children: ReactNode }): ReactElement {
  return <div className="[&_svg]:h-auto [&_svg]:w-full" style={FULL}>{children}</div>;
}

function Places(): ReactElement {
  return (
    <div className={WIDE}>
      {DESTINATIONS.slice(from).map((d, i) => (
        <Card key={d.id} padded="sm">
          <Frame><Fluid><DestinationArt id={d.id} width={360} height={240} animate={!still}>{i === 0 && <foreignObject x="70" y="92" width="96" height="96"><Otter size={96} stage="pocketer" pose="float" label="An otter, floating" /></foreignObject>}</DestinationArt></Fluid></Frame>
          <h2 className="mt-3 text-lg">{d.name}</h2>
          <p className="text-ink-2">{d.blurb}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Frame label="Postcard"><Fluid><DestinationArt id={d.id} width={360} height={240} variant="postcard" timeOfDay="dusk" animate={false} /></Fluid></Frame>
            <Frame label="Thumb"><Fluid><DestinationArt id={d.id} width={360} height={240} variant="thumb" /></Fluid></Frame>
            <Frame label="Not yet known"><Fluid><DestinationArt id={d.id} width={360} height={240} dimmed /></Fluid></Frame>
          </div>
          {d.rumour && <p className="mt-2 text-sm italic text-ink-2">{d.rumour}</p>}
        </Card>
      ))}
    </div>
  );
}

function Tides(): ReactElement {
  const [id, setId] = useState(query.get('place') ?? 'cove-edge');
  return (
    <div className={WIDE}>
      <Select label="Place" value={id} onChange={setId} options={DESTINATIONS.map((d) => ({ value: d.id, label: d.name }))} />
      <div className="grid grid-cols-2 gap-3">
        {(['dawn', 'day', 'dusk', 'night'] as const).map((t) => <Frame key={t} label={t}><Fluid><DestinationArt id={id} width={360} height={240} timeOfDay={t} animate={!still} /></Fluid></Frame>)}
        {(['low', 'mid', 'high'] as const).map((t) => <Frame key={t} label={`${t} tide`}><Fluid><DestinationArt id={id} width={360} height={240} tide={t} animate={!still} /></Fluid></Frame>)}
      </div>
    </div>
  );
}

function Neighbours(): ReactElement {
  const [pose, setPose] = useState<'idle' | 'wave' | 'gift'>((query.get('pose') as 'idle' | null) ?? 'idle');
  const [turn, setTurn] = useState(0);
  return (
    <div className={WIDE}>
      <SegmentedControl label="Pose" options={['idle', 'wave', 'gift']} value={pose} onChange={(p) => { setPose(p as typeof pose); setTurn((n) => n + 1); }} />
      <div className="grid grid-cols-2 gap-3">
        {NEIGHBOURS.slice(from).map((n) => (
          <Card key={n.id} padded="sm" className="flex flex-col items-stretch justify-start" onClick={() => { neighbourCue(n.id); setTurn((t) => t + 1); }}>
            <div className="flex justify-center rounded-lg bg-surface-2 py-3"><NeighbourArt key={`${pose}${turn}`} id={n.id} size={116} pose={pose} animate={!still} /></div>
            <h2 className="mt-2 text-base">{n.name}</h2>
            <p className="text-xs text-ink-2">{n.species}. {n.role}.</p>
            <p className="mt-1 text-sm">{neighbourLine(n.id, pose === 'gift' ? 'gift' : 'greet', `demo-${turn}`)}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Finds({ pack }: { pack: WorldPack }): ReactElement {
  const [place, setPlace] = useState(query.get('place') ?? 'cove-edge');
  const [picked, setPicked] = useState<Record<string, string>>({});
  return (
    <div className={WIDE}>
      <Select label="Place" value={place} onChange={setPlace} options={DESTINATIONS.map((d) => ({ value: d.id, label: d.name }))} />
      {destination(place).discoveries.slice(from).map((id, i) => {
        const d = discovery(id, pack);
        return (
          <Card key={id}>
            <div className="flex items-center gap-3">
              <DiscoveryGlyph kind={d.kind} destinationId={place} size={56} fresh={i === 0} />
              <div className="min-w-0"><h2 className="text-lg">{d.title}</h2><p className="text-xs text-ink-2">{d.kind}, {d.rarity}</p></div>
            </div>
            <p className="mt-3">{composeVoyageStory({ ...base, destinationId: place, length: destination(place).lengths[0]!, seen: destination(place).discoveries.filter((x) => x !== id) }, pack).beats[1]}</p>
            <p className="mt-3 font-bold">{d.question}</p>
            <div className="mt-2 grid gap-2">
              {d.replies.map((r) => <Button key={r.id} variant={picked[id] === r.id ? 'primary' : 'secondary'} size="sm" block onClick={() => setPicked((p) => ({ ...p, [id]: r.id }))}>{r.text}</Button>)}
            </div>
            <p className="mt-3 text-sm text-ink-2">{opinionLine(id, MAPLE, pack)} {opinionLine(id, FINN, pack)}</p>
            <p className="mt-1 text-xs text-ink-2">A mischievous otter would answer {otterPicksReply(d, { pluck: 5, wonder: 5, tenderness: 5, mischief: 9, stillness: 5 }, id)}.</p>
          </Card>
        );
      })}
    </div>
  );
}

function Facts({ pack }: { pack: WorldPack }): ReactElement {
  return (
    <div className="grid gap-3">
      {pack.facts.slice(from).map((f) => (
        <Card key={f.id} padded="sm">
          <div className="flex items-start justify-between gap-2"><h2 className="text-base">{f.title}</h2><Chip size="sm">{HEDGE_LABELS[f.hedge]}</Chip></div>
          <p className="mt-1">{f.body}</p><p className="mt-1 text-xs text-ink-2">{factSourceHint(f.id, pack)}</p>
        </Card>
      ))}
    </div>
  );
}

const base: StoryContext = {
  seed: 'demo', destinationId: 'tall-green', length: 'long', crew: [aboard(MAPLE), aboard(FINN)], season: 'longlight', tide: 'mid', timeOfDay: 'day', seen: [],
};
const CREWS: Record<string, (a?: string, b?: string) => { crew: CrewMember[]; home?: StoryContext['home'] }> = {
  Both: (a, b) => ({ crew: [aboard(MAPLE, 'paddling', a), aboard(FINN, 'paddling', b)] }),
  Rider: (a, b) => ({ crew: [aboard(MAPLE, 'paddling', a), aboard(FINN, 'riding-along', b)] }),
  Solo: (a) => ({ crew: [aboard(MAPLE, 'paddling', a)], home: FINN }),
};

function Stories({ pack }: { pack: WorldPack }): ReactElement {
  const [voyage, setVoyage] = useState(Number(query.get('seed') ?? 1));
  const [place, setPlace] = useState(query.get('place') ?? 'tall-green');
  const [length, setLength] = useState<VoyageLength>('long');
  const [who, setWho] = useState('Both');
  const [item, setItem] = useState<string>(query.get('item') ?? 'shared-snack');
  const [hour, setHour] = useState<TimeOfDay>((query.get('hour') as TimeOfDay | null) ?? 'day');
  const dest = destination(place);
  const use = dest.lengths.includes(length) ? length : dest.lengths[0]!;
  const story = useMemo(
    () => composeVoyageStory({
      ...base, seed: `demo-${voyage}`, destinationId: place, length: use, timeOfDay: hour,
      seen: LEFT && dest.discoveries.includes(LEFT) ? dest.discoveries.filter((id) => id !== LEFT) : [],
      ...CREWS[who]!(item || undefined),
    }, pack),
    [voyage, dest, place, use, hour, who, item, pack],
  );
  const found = discovery(story.discoveryId, pack);
  return (
    <div className={WIDE}>
      <Card>
        <div className="grid gap-3">
          <Select label="Place" value={place} onChange={setPlace} options={DESTINATIONS.map((d) => ({ value: d.id, label: d.name }))} />
          <SegmentedControl label="Length" options={dest.lengths} value={use} onChange={(v) => setLength(v as VoyageLength)} />
          <SegmentedControl label="Hour" options={['dawn', 'day', 'dusk', 'night']} value={hour} onChange={(v) => setHour(v as TimeOfDay)} />
          <SegmentedControl label="Crew" options={Object.keys(CREWS)} value={who} onChange={setWho} />
          <Select label="Packed" value={item} onChange={setItem} options={SATCHEL_ITEMS.map((s) => ({ value: s.id, label: `${s.icon} ${s.name}` }))} />
        </div>
      </Card>
      <article className="overflow-hidden rounded-2xl bg-surface shadow-card">
        <Fluid><DestinationArt id={place} width={360} height={240} timeOfDay={hour} animate={!still} /></Fluid>
        <div className="grid gap-3 p-4">
          {story.beats.map((b, i) => (
            <div key={i} className="flex items-start gap-3">
              {story.beatKinds[i] === 'neighbour' && story.neighbourId && <NeighbourArt id={story.neighbourId} size={72} pose={story.flags.neighbourGift ? 'gift' : 'wave'} animate={!still} />}
              {story.beatKinds[i] === 'discovery' && <DiscoveryGlyph kind={found.kind} destinationId={place} size={48} fresh={!still} />}
              <p className="min-w-0 leading-relaxed">{b}</p>
            </div>
          ))}
          {story.blanks.map((b) => <p key={b.id} className="rounded-xl bg-surface-2 p-3 text-sm"><span className="block text-xs text-ink-2">{b.prompt}</span>{fillBlank(b.stem, voyage % 2 ? '' : 'mostly kelp')}</p>)}
          <p className="text-xs text-ink-2">{story.skeletonId}. {story.sideFinds.length} side finds. {story.keepsakeItemId ? 'A keepsake.' : 'No keepsake.'} Steer: {SATCHEL_ITEMS.find((s) => s.id === item)?.steers}</p>
        </div>
      </article>
      <Button block onClick={() => setVoyage((v) => v + 1)}>Another voyage</Button>
    </div>
  );
}

function World(): ReactElement {
  const [day, setDay] = useState(0);
  const at = new Date(now() + day * 86_400_000);
  const clock = coveClock(at, 'north');
  const status = (stage: OtterStage, tides: number): ReactElement => (
    <ul className="grid gap-1 text-sm">
      {DESTINATIONS.map((d) => {
        const s = destinationStatus(d, { stages: [stage], coupleTides: tides, at, hemisphere: 'north' });
        return <li key={d.id}><b>{s.known ? d.name : 'Somewhere'}</b>: {s.open ? 'open' : blockerText(s.blockers[0]!, at)}</li>;
      })}
    </ul>
  );
  return (
    <div className={WIDE}>
      <Card>
        <div className="flex items-center gap-3"><MoonGlyph fraction={clock.moon.fraction} size={56} /><div><h2 className="text-lg">{at.toDateString()}</h2><p className="text-ink-2">{clock.label}</p></div></div>
        <div className="mt-3 flex flex-wrap gap-2">{Array.from({ length: 16 }, (_, i) => <MoonGlyph key={i} fraction={i / 16} size={28} />)}</div>
        <div className="mt-3 flex gap-2"><Button size="sm" variant="secondary" onClick={() => setDay((d) => d + 1)}>Next day</Button><Button size="sm" variant="secondary" onClick={() => setDay((d) => d + 30)}>Next month</Button></div>
      </Card>
      <Card><h2 className="mb-2 text-lg">A paddler with 12 tides</h2>{status('paddler', 12)}</Card>
      <Card><h2 className="mb-2 text-lg">A forager with 60 tides</h2>{status('forager', 60)}</Card>
      <Card><h2 className="mb-2 text-lg">Satchel</h2><ul className="grid gap-2 text-sm">{SATCHEL_ITEMS.map((s) => <li key={s.id}>{s.icon} <b>{s.name}</b>. {s.blurb} <span className="text-ink-2">{s.steers}</span></li>)}</ul></Card>
      {SEASONS.map((s) => <Card key={s.id}><h2 className="text-lg">{s.name}</h2><p className="text-ink-2">{s.blurb}</p><p className="mt-2 text-sm">{s.lines[0]}</p></Card>)}
      {HIDDEN_COVES.map((c) => <Card key={c.id} padded="sm"><h2 className="text-base">{c.order}. {c.name}</h2><p className="text-sm">{c.foundLine}</p><p className="mt-1 text-sm text-ink-2">{c.cousin.name}, {c.cousin.species}. {c.cousin.blurb}</p></Card>)}
    </div>
  );
}

/** Everything drawn, on one page: ?view=sheet, wide window. */
function Sheet(): ReactElement {
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-4 gap-2">
        {DESTINATIONS.flatMap((d) => [
          <DestinationArt key={d.id} id={d.id} width={270} height={180} animate={!still} />,
          <DestinationArt key={`${d.id}n`} id={d.id} width={270} height={180} timeOfDay="night" tide="low" animate={!still} />,
        ])}
      </div>
      <div className="grid grid-cols-8 gap-2">
        {NEIGHBOURS.map((n, i) => <NeighbourArt key={n.id} id={n.id} size={132} pose={(['idle', 'wave', 'gift'] as const)[i % 3]} animate={!still} />)}
      </div>
      <div className="flex flex-wrap gap-2">
        {(['creature', 'object', 'place', 'weather', 'sound'] as const).flatMap((kind) => DESTINATIONS.slice(0, 4).map((d) => <DiscoveryGlyph key={`${kind}${d.id}`} kind={kind} destinationId={d.id} size={64} />))}
        {Array.from({ length: 16 }, (_, i) => <MoonGlyph key={i} fraction={i / 16} size={44} />)}
      </div>
    </div>
  );
}

function Demo(): ReactElement {
  const [view, setView] = useState(query.get('view') ?? 'places');
  const pack = useWorldPack();
  if (view === 'sheet') return <div className="h-dvh overflow-auto bg-bg p-3"><Sheet /></div>;
  const needs = (draw: (p: WorldPack) => ReactElement): ReactElement => (pack ? draw(pack) : <Skeleton className="h-64" />);
  return (
    <Screen back={false} title="World and Lore Pack" tone="cove" headerExtra={<Tabs label="Part of the kit" tabs={VIEWS} value={view} onChange={setView} />}>
      {view === 'places' && <Places />}
      {view === 'tides' && <Tides />}
      {view === 'neighbours' && <Neighbours />}
      {view === 'finds' && needs((p) => <Finds pack={p} />)}
      {view === 'facts' && needs((p) => <Facts pack={p} />)}
      {view === 'stories' && needs((p) => <Stories pack={p} />)}
      {view === 'world' && <World />}
    </Screen>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(<StrictMode><Demo /><UiRoot /></StrictMode>);
