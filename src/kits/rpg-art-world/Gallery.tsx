// The contact sheet: every id in every state, on one page. For dev tools and screenshots, not for players.
// Opens where `?state=<json>` says (any field of GalleryState), so two phones can be shown the very same thing.
import { useEffect, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { now } from '@/core/sdk';
import { Button, ChipGroup, Row, Section, Select, Slider, Stack, Stepper, Switch } from '@/core/ui';
import type { HeroLook, Id, MarkId } from '@/kits/rpg-engine';
import { normalizeLook, withKin, withPalette } from '@/kits/rpg-art';
import { CampScene } from './CampScene';
import { FAMILY_LABELS, MARK_LABELS, REGION_LABELS, STATION_LABELS } from './describe';
import { FAMILY_ART } from './families';
import { FrayMascot } from './FrayMascot';
import { MAIN_LINES, REGION_IDS, starSlot } from './geom';
import { CAST_IDS, FAMILY_IDS, FOLK_IDS, SNARL_IDS, STATION_IDS, WEATHER_IDS } from './ids';
import { LooseEnd } from './LooseEnd';
import { MooringKnot } from './MooringKnot';
import { NpcPortrait } from './NpcPortrait';
import { regionPalette } from './palette';
import { RegionBackdrop } from './RegionBackdrop';
import { RopewalkScene } from './RopewalkScene';
import { SnarlCenter, SnarlFigure } from './SnarlFigure';
import type { BackdropVariant, FrayMood, KettleState, KnotView, LooseEndMood, NpcExpression, RegionId, WeatherId, WorldMapIsland } from './types';
import { WorldMap } from './WorldMap';

const VIEWS = ['Ends', 'Fields', 'Snarls', 'Cast', 'Locals', 'Places', 'Map', 'Camp', 'Mooring', 'Ropewalk', 'Fray', 'Pair'] as const;
type View = (typeof VIEWS)[number];
const MOODS: LooseEndMood[] = ['tangled', 'wary', 'winding-up', 'settling', 'settled'];
const FACES: NpcExpression[] = ['plain', 'pleased', 'huffy', 'moved'];
const FRAYS: FrayMood[] = ['bouncy', 'holding', 'tangled', 'proud', 'asleep'];
const VARIANTS: BackdropVariant[] = ['battle', 'scene', 'camp', 'map'];
const KETTLES: KettleState[] = ['cold', 'warming', 'whistling'];
const MARKS = Object.keys(MARK_LABELS) as MarkId[];
const STAR_NAMES = ['Biscuit', 'Second Attempt', 'The Long Way Home', 'Kettle', 'Nearly There', 'Odd Socks', 'Rainy Tuesday', 'Lantern', 'Hush', 'The One We Named Twice'];

interface GalleryState {
  view: View; mood: LooseEndMood; tier: 1 | 2 | 3 | 4; tangle: number; face: NpcExpression; region: RegionId; variant: BackdropVariant;
  weather: WeatherId | 'none'; phase: number; staggered: boolean; windUp: number; settled: boolean; tied: number; lanterns: 1 | 2;
  /** Server time at which the next line was tied; the map lights it from there. 0: nothing was tied. */
  tieAt: number;
  kettle: KettleState; away: 'none' | 'a' | 'b'; alone: boolean; me: 'a' | 'b'; pullA: number; pullB: number; lit: boolean; level: number; still: boolean;
}
const START: GalleryState = {
  view: 'Ends', mood: 'tangled', tier: 1, tangle: 100, face: 'plain', region: 'pebble-harbor', variant: 'battle', weather: 'none', phase: 0,
  staggered: false, windUp: 3, settled: false, tied: 3, lanterns: 2, tieAt: 0, kettle: 'warming', away: 'none', alone: false, me: 'a',
  pullA: 30, pullB: 70, lit: false, level: 3, still: false,
};

function readState(): GalleryState {
  const q = new URLSearchParams(window.location.search);
  let given: Partial<GalleryState> = {};
  try {
    const parsed: unknown = JSON.parse(q.get('state') ?? '{}');
    if (parsed && typeof parsed === 'object') given = parsed;
  } catch {
    // A mistyped link opens the first view.
  }
  const view = VIEWS.find((v) => v.toLowerCase() === String(q.get('view') ?? given.view ?? '').toLowerCase());
  return { ...START, ...given, view: view ?? 'Ends' };
}

const look = (kin: Parameters<typeof withKin>[1], palette: Id): HeroLook => withPalette(withKin(normalizeLook(null), kin), palette);
const LOOK_A = look('otter', 'river-brown');
const LOOK_B = look('heron', 'sea-foam');

function Tile({ region, note, children }: { region: RegionId; note?: string; children: ReactNode }): JSX.Element {
  return (
    <figure className="min-w-0">
      <div className="grid place-items-center rounded-xl p-2" style={{ background: regionPalette(region).a }}>{children}</div>
      {note && <figcaption className="truncate pt-0.5 text-center text-xs text-ink-2">{note}</figcaption>}
    </figure>
  );
}
const Frame = ({ children, ratio = '3 / 2' }: { children: ReactNode; ratio?: string }): JSX.Element => (
  <div className="relative overflow-hidden rounded-card" style={{ aspectRatio: ratio }}>{children}</div>
);
const at = (n: number): RegionId => REGION_IDS[n % REGION_IDS.length]!;

/** The map after `tied` lines, plus one that was just tied when `tieAt` is set. */
function TieDemo({ s, still }: { s: GalleryState; still: boolean }): JSX.Element {
  const [seen, setSeen] = useState(false);
  const [open, setOpen] = useState(s.tieAt > 0 && now() >= s.tieAt);
  const [picked, setPicked] = useState('');
  useEffect(() => {
    setSeen(false);
    if (s.tieAt <= 0) {
      setOpen(false);
      return;
    }
    const t = setTimeout(() => setOpen(true), Math.max(0, s.tieAt - now()));
    return () => clearTimeout(t);
  }, [s.tieAt]);
  const tied = Math.min(10, s.tied + (open ? 1 : 0));
  const islands: WorldMapIsland[] = REGION_IDS.map((regionId, i) => ({
    regionId, state: i < tied ? 'tied' : i === tied ? 'current' : i === tied + 1 ? 'reachable' : 'far', flag: i % 3 === 1,
  }));
  return (
    <Stack gap={2}>
      <WorldMap
        islands={islands} lanterns={s.lanterns} still={still} onIsland={setPicked}
        lines={MAIN_LINES.map((l) => ({ from: l.from, to: l.to, tied: l.index < tied, justLit: open && !seen && l.index === s.tied }))}
        stars={STAR_NAMES.slice(0, tied).map((name, i) => ({ name, ...starSlot(i) }))}
        litClock={open ? { at: s.tieAt, now: now() } : undefined} onLitDone={() => setSeen(true)}
      />
      <p className="text-sm text-ink-2" data-testid="lit-state">{s.tieAt ? (seen ? 'Line seen' : open ? 'Line lighting' : 'Line waiting') : 'No new line'}</p>
      <p className="text-sm text-ink-2" data-testid="picked">{picked ? REGION_LABELS[picked as RegionId] : 'Tap an island'}</p>
    </Stack>
  );
}

const KNOTS: KnotView[] = [{ need: 'soaked', untied: false, by: 'a' }, { need: 'lit', untied: true, by: 'b' }, { need: 'any', untied: false }];
const ENDS: { family: Id; name: string; mood: LooseEndMood; tangle: number }[] = [
  { family: 'ravels', name: 'Loose Thread', mood: 'tangled', tangle: 100 }, { family: 'left-behinds', name: 'Odd Sock', mood: 'wary', tangle: 60 },
  { family: 'clingers', name: 'Old Habit', mood: 'winding-up', tangle: 25 }, { family: 'dawdles', name: 'In A Minute', mood: 'settled', tangle: 0 },
];

export function WorldArtGallery(): JSX.Element {
  const [s, setState] = useState(readState);
  const [plays, setPlays] = useState(0);
  const set = (patch: Partial<GalleryState>): void => setState((old) => ({ ...old, ...patch }));
  // A new link in the same tab (or the back button) shows its state without a reload.
  useEffect(() => {
    const reread = (): void => setState(readState());
    window.addEventListener('popstate', reread);
    return () => window.removeEventListener('popstate', reread);
  }, []);
  const { still } = s;
  const camp = (kettle: KettleState, region: RegionId, guests: Id[]): JSX.Element => (
    <Frame><CampScene
      regionId={region} a={LOOK_A} b={s.alone ? undefined : LOOK_B} aName="Wren" bName="Mo" kettle={kettle} guests={guests} me={s.me}
      frayHolds={s.away !== 'none'} frayHoldsSeat={s.away === 'a' ? 'a' : 'b'} still={still}
    /></Frame>
  );
  const pickRegion = <Select label="Place" options={REGION_IDS.map((r) => ({ value: r, label: REGION_LABELS[r] }))} value={s.region} onChange={(region) => set({ region: region as RegionId })} />;

  const views: Record<View, () => JSX.Element> = {
    Ends: () => (
      <>
        <ChipGroup label="Mood" options={MOODS} value={s.mood} onChange={(mood) => { set({ mood: mood as LooseEndMood }); setPlays(plays + 1); }} />
        <Slider label="Tangle left" value={s.tangle} onChange={(tangle) => set({ tangle })} />
        <Button size="sm" onClick={() => setPlays(plays + 1)}>Tug them all</Button>
        <div className="grid grid-cols-4 gap-1.5">
          {FAMILY_IDS.flatMap((f, n) => ([1, 2, 3, 4] as const).map((t) => (
            <Tile key={`${f}${t}`} region={at(n + t)} note={t === 1 ? FAMILY_LABELS[f] : undefined}>
              <LooseEnd defId={`${f}-${t}`} family={f} tier={t} mood={s.mood} tangle={s.tangle} tug={plays} size={72} still={still}
                art={f === 'left-behinds' && t % 2 === 0 ? 'le-left-behinds-mitten' : undefined} marks={t === 4 ? MARKS.slice(0, 5) : t === 3 ? [MARKS[n % 6]!] : undefined} />
            </Tile>
          )))}
          {FAMILY_IDS.map((f) => <Tile key={f} region="pebble-harbor"><LooseEnd defId={f} family={f} tier={1} mood="tangled" silhouette size={72} /></Tile>)}
          {(['left-behinds', 'tin-things'] as const).flatMap((f, n) => Object.keys(FAMILY_ART[f].variants).map((o, i) => (
            <Tile key={o} region={at(n * 4 + i)} note={o}><LooseEnd defId={o} family={f} art={`le-${f}-${o}`} tier={(i + 1) as 1} mood={s.mood} tangle={s.tangle} tug={plays} size={72} still={still} /></Tile>
          )))}
          <Tile region="greenhush" note="Unknown"><LooseEnd defId="?" family="ravels-of-old" tier={2} mood={s.mood} size={72} still={still} decorative /></Tile>
        </div>
      </>
    ),
    Fields: () => (
      <>
        <Stepper label="Tier" value={s.tier} min={1} max={4} onChange={(tier) => set({ tier: tier as 1 })} />
        {REGION_IDS.map((r) => (
          <Frame key={r}>
            <RegionBackdrop regionId={r} variant="battle" still={still} />
            <div className="absolute inset-x-0 bottom-2 flex flex-wrap justify-center gap-x-3">
              {FAMILY_IDS.map((f) => <LooseEnd key={f} defId={f} family={f} tier={s.tier} mood={s.mood} size={70} still={still} />)}
            </div>
          </Frame>
        ))}
      </>
    ),
    Snarls: () => (
      <>
        <Row wrap gap={3}>
          <Stepper label="Phase" value={s.phase} min={0} max={2} onChange={(phase) => set({ phase })} />
          <Stepper label="Rounds to the wind-up" value={s.windUp} min={0} max={3} onChange={(windUp) => set({ windUp })} />
        </Row>
        <Switch label="Off balance" value={s.staggered} onChange={(staggered) => set({ staggered })} />
        <Switch label="Settled" value={s.settled} onChange={(settled) => set({ settled })} />
        {[...SNARL_IDS, 'misfile'].map((id, i) => (
          <Frame key={id}>
            <RegionBackdrop regionId={at(i)} variant="battle" still={still} />
            <div className="absolute inset-0 grid place-items-end justify-center pb-1.5">
              <SnarlFigure snarlId={`snarl-${id}`} phase={s.phase} staggered={s.staggered} windUpIn={s.windUp} settled={s.settled} size={280} still={still}
                knots={KNOTS.map((k, n) => (n === 0 ? { ...k, untied: s.phase > 0 } : k)).concat(i === 0 ? KNOTS : [])} />
            </div>
          </Frame>
        ))}
        <div className="grid grid-cols-2 gap-1.5">
          {SNARL_IDS.flatMap((id, i) => [3, 2, 1, 0].map((n) => (
            <Tile key={`${id}${n}`} region={at(i)} note={n ? `${n} to go` : 'any moment'}><SnarlFigure snarlId={id} phase={s.phase} knots={[]} windUpIn={n} size={140} still={still} /></Tile>
          )))}
        </div>
        <div className="grid grid-cols-5 gap-1.5">{[...SNARL_IDS, 'misfile'].map((id, i) => <Tile key={id} region={at(i + 3)}><SnarlCenter snarlId={id} size={52} /></Tile>)}</div>
        <div className="grid grid-cols-2 gap-1.5">{SNARL_IDS.map((id) => <Tile key={id} region="pebble-harbor"><SnarlFigure snarlId={id} phase={0} knots={[]} silhouette size={140} /></Tile>)}</div>
      </>
    ),
    Cast: () => (
      <>
        {pickRegion}
        <div className="grid grid-cols-4 gap-1.5">
          {[...CAST_IDS.map((c) => `npc-${c}`), 'npc-fray', 'npc-hale-oarlock', 'npc-hartley-splice'].flatMap((id, n) => FACES.map((f, i) => (
            <Tile key={`${id}${f}`} region={at(n + i)} note={i === 0 ? id.slice(4) : undefined}><NpcPortrait npcId={id} expression={f} regionId={s.region} size={72} still={still} /></Tile>
          )))}
        </div>
      </>
    ),
    Locals: () => (
      <>
        <ChipGroup label="Expression" options={FACES} value={s.face} onChange={(face) => set({ face: face as NpcExpression })} />
        <div className="grid grid-cols-4 gap-1.5">
          {[...FOLK_IDS, 'seal'].flatMap((f, n) => [1, 2, 3, 4].map((v) => <Tile key={`${f}${v}`} region={at(n * 2 + v)} note={v === 1 ? f : undefined}><NpcPortrait npcId={`folk-${f}-${v}`} expression={s.face} size={72} still={still} /></Tile>))}
        </div>
      </>
    ),
    Places: () => (
      <>
        <ChipGroup label="Variant" options={VARIANTS} value={s.variant} onChange={(variant) => set({ variant: variant as BackdropVariant })} />
        <ChipGroup label="Weather" options={['none', ...WEATHER_IDS]} value={s.weather} onChange={(weather) => set({ weather: weather as WeatherId })} />
        <div className={s.variant === 'map' ? 'grid grid-cols-2 gap-2' : 'grid gap-2'}>
          {REGION_IDS.map((r) => (
            <Frame key={r} ratio={s.variant === 'map' ? '9 / 16' : undefined}><RegionBackdrop regionId={r} variant={s.variant} weather={s.weather} title={REGION_LABELS[r]} still={still} /></Frame>
          ))}
        </div>
      </>
    ),
    Map: () => (
      <>
        <TieDemo s={s} still={still} />
        <Stepper label="Lines tied" value={s.tied} min={0} max={10} onChange={(tied) => set({ tied, tieAt: 0 })} />
        <Row gap={2} wrap>
          <Button onClick={() => set({ tied: Math.min(8, s.tied), tieAt: now() })}>Tie a line</Button>
          <Button variant="secondary" onClick={() => set({ lanterns: s.lanterns === 2 ? 1 : 2 })}>One lantern or two</Button>
        </Row>
      </>
    ),
    Camp: () => (
      <>
        {pickRegion}
        <ChipGroup label="Away" options={['none', 'a', 'b']} value={s.away} onChange={(away) => set({ away: away as 'a' })} />
        <Switch label="No second hero yet" value={s.alone} onChange={(alone) => set({ alone })} />
        {KETTLES.map((k, i) => <div key={k}>{camp(k, at(REGION_IDS.indexOf(s.region) + i), ['dabble', 'npc-oona-tack', 'folk-frog-2'].slice(0, i + 1))}</div>)}
      </>
    ),
    Mooring: () => (
      <>
        <div className="flex justify-center"><MooringKnot regionId={s.region} ends={{ a: s.pullA, b: s.pullB }} lit={s.lit} size={320} still={still} /></div>
        <Slider label="Left end" value={s.pullA} onChange={(pullA) => set({ pullA })} />
        <Slider label="Right end" value={s.pullB} onChange={(pullB) => set({ pullB })} />
        <Switch label="Lit" value={s.lit} onChange={(lit) => set({ lit })} />
        {pickRegion}
      </>
    ),
    Ropewalk: () => (
      <>
        <RopewalkScene
          stations={Object.fromEntries(STATION_IDS.map((id) => [id, s.level]))} still={still} highlight="hearth" onStation={() => undefined} onGuest={() => undefined}
          guests={['dabble', 'oona-tack', 'folk-gull-1', 'barnaby-crank']}
        />
        <Stepper label="Level of every station" value={s.level} min={1} max={5} onChange={(level) => set({ level })} />
        <RopewalkScene stations={Object.fromEntries(STATION_IDS.map((id, i) => [id, i]))} guests={[]} still={still} title={`All at once: ${Object.values(STATION_LABELS).join(', ')}`} />
      </>
    ),
    Fray: () => (
      <div className="grid grid-cols-2 gap-2">
        {FRAYS.map((m, i) => <Tile key={m} region={at(i)} note={m}><FrayMascot mood={m} size={130} still={still} /></Tile>)}
        <Tile region="winterline" note="holding, to the left"><FrayMascot mood="holding" side="left" size={130} still={still} /></Tile>
      </div>
    ),
    Pair: () => (
      <>
        <TieDemo s={s} still={still} />
        {camp(s.kettle, s.region, ['dabble', 'npc-somebody-new'])}
        <Frame>
          <RegionBackdrop regionId={s.region} variant="battle" weather={s.weather} still={still} />
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1">
            {ENDS.map((e, i) => <LooseEnd key={e.name} defId={e.name} family={e.family} name={e.name} mood={e.mood} tangle={e.tangle} tier={(i + 1) as 1} size={78} still={still} />)}
          </div>
        </Frame>
        <Frame>
          <RegionBackdrop regionId="the-mutterings" variant="battle" still={still} />
          <div className="absolute inset-0 grid place-items-end justify-center pb-1.5"><SnarlFigure snarlId="rumor" phase={s.phase} knots={KNOTS} windUpIn={2} size={280} still={still} /></div>
        </Frame>
      </>
    ),
  };

  return (
    <main className="min-h-dvh bg-bg px-3 py-4 text-ink" data-view={s.view}>
      <Stack gap={4}>
        <h1 className="font-display text-xl font-semibold">World Art</h1>
        <ChipGroup label="Show" options={[...VIEWS]} value={s.view} onChange={(view) => set({ view: view as View })} />
        <Switch label="Hold still" value={still} onChange={(v) => set({ still: v })} />
        <Section title={s.view}><Stack gap={3}>{views[s.view]()}</Stack></Section>
      </Stack>
    </main>
  );
}
