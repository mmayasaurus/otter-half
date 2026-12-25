// http://127.0.0.1:5173/src/kits/meta-seasons/dev/demo.html
// ?state=walking&at=/almanac/paths&as=wren opens one screen in one state; without `at` you get the gallery.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { go, useNav } from '@/core/nav';
import { Button, Card, Chip, Screen, SegmentedControl, UiRoot } from '@/core/ui';
import {
  AlmanacScreen, almanacSlots, DayGarland, MoonGlyph, PathTrail, PATHS, SeasonBadge, TodayRibbon, YourDaysEditor,
} from '../index';
import { Scene, type SceneId } from '../components/art';
import { pathTone } from '../components/tones';
import { TIDES } from '../content/tides';
import { type DemoState, type DemoWorld, isState, loadDemo, STATES } from './seed';

const query = new URLSearchParams(location.search);
const wanted = query.get('state');
const at = query.get('at');
const theme = query.get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;
if (at?.startsWith('/almanac')) history.replaceState(null, '', at);

const ROUTES = ['/almanac', '/almanac/paths', '/almanac/paths/greenwater', '/almanac/days', '/almanac/days/new', '/almanac/raft-days', '/almanac/raft-days/5', '/almanac/raft-days/6', '/almanac/raft-days/7', '/almanac/tide/tide.first-slides'];

function HomeSlot() {
  const useCard = almanacSlots.homeCard;
  const card = useCard();
  return card ? <><p className="text-sm text-ink-2">{card.id} · {card.priority}</p>{card.render()}</> : <p className="text-ink-2">No home card in this state.</p>;
}
function SettingsSlot() {
  const useSection = almanacSlots.settingsSection;
  return useSection()?.render() ?? null;
}

function Gallery({ world, load }: { world: DemoWorld; load(s: DemoState, as: 'juno' | 'wren'): void }) {
  return (
    <Screen title="The Almanac demo" back={false}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap gap-2">
          {STATES.map((s) => <Chip key={s} selected={s === world.state} onClick={() => load(s, world.me)}>{s}</Chip>)}
        </div>
        <SegmentedControl label="Phone" value={world.me} options={['juno', 'wren']} onChange={(as) => load(world.state, as)} />
        <div className="flex flex-wrap gap-2">
          {ROUTES.map((r) => <Chip key={r} size="sm" onClick={() => go(r)}>{r}</Chip>)}
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => world.stamp(false, false)}>Stamp mine</Button>
          <Button size="sm" variant="secondary" onClick={() => world.stamp(true, true)}>Both and a hold</Button>
        </div>
        <h2 className="font-display text-xl font-bold">Home card</h2>
        <HomeSlot />
        <h2 className="font-display text-xl font-bold">Settings</h2>
        <SettingsSlot />
        <h2 className="font-display text-xl font-bold">Pieces</h2>
        <Card className="flex flex-col items-start gap-4">
          <SeasonBadge /><SeasonBadge size="md" /><TodayRibbon />
          <span className="flex gap-2">{[0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88].map((a) => <MoonGlyph key={a} age={a} size={32} />)}</span>
          <DayGarland kind="anniversary" label="Our anniversary" /><DayGarland kind="birthday" label="Wren" /><DayGarland kind="custom" />
        </Card>
        {PATHS.map((p) => <Card key={p.id} data-tone={pathTone(p.id)}><PathTrail pathId={p.id} window={7} /></Card>)}
        <h2 className="font-display text-xl font-bold">Scenes</h2>
        {[...(['spring', 'summer', 'autumn', 'winter'] as const), ...TIDES.map((x) => x.id as SceneId)].map((id) => (
          <Card key={id} padded={false} className="overflow-hidden"><Scene id={id} /><p className="p-2 text-sm text-ink-2">{id}</p></Card>
        ))}
        <h2 className="font-display text-xl font-bold">Your Days editor</h2>
        <YourDaysEditor />
      </div>
    </Screen>
  );
}

function Demo() {
  const [world, setWorld] = useState<DemoWorld | null>(null);
  const { full } = useNav();
  const load = (s: DemoState, as: 'juno' | 'wren') => {
    world?.stop();
    void loadDemo(s, as).then(setWorld);
  };
  useEffect(() => {
    void loadDemo(isState(wanted) ? wanted : 'walking', query.get('as') === 'wren' ? 'wren' : 'juno').then(setWorld);
  }, []);
  if (!world) return null;
  return full.startsWith('/almanac') ? <AlmanacScreen key={`${world.state}${world.me}`} /> : <Gallery world={world} load={load} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Demo />
    <UiRoot />
  </StrictMode>,
);
