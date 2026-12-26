// The Catch Book: one shared page per fish. Hooks say who has met it; nothing in here counts one of you against the other.
import { useState } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { TabPanel, Tabs } from '@/core/ui';
import type { Id } from '@/kits/rpg-engine';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { ODDITIES, spotOf, speciesAt } from '../content';
import { T } from '../content/lines';
import type { OddityDef, SpeciesDef } from '../model';
import { say } from '../say';
import { useFishing } from '../state/useFishing';
import { FishArt, Hooks } from './FishArt';

const ODD = 'oddities';
function Plate({ def }: { def: SpeciesDef | OddityDef }): JSX.Element {
  const f = useFishing();
  const nav = useNav();
  if (!f.shelf.has(def.id)) {
    return (
      <button type="button" onClick={() => nav.go(`/book/${def.id}`)} className="flex min-h-40 w-full flex-col items-center rounded-card border-2 border-dashed border-line-strong bg-surface-2 px-2.5 pt-4 pb-3 text-center text-ink">
        <FishArt id={def.id} size={96} silhouette />
        <span className="mt-2 font-bold text-ink-2">{say(T.notMet)}</span>
        <span className="mt-0.5 text-sm leading-snug text-ink-2">{def.hint}</span>
      </button>
    );
  }
  const both = f.both(def.id);
  return (
    <button type="button" onClick={() => nav.go(`/book/${def.id}`)} className="relative flex min-h-40 w-full flex-col items-center justify-center rounded-card border border-line bg-surface px-2.5 pt-8 pb-3 text-center text-ink shadow-card transition-transform active:translate-y-0.5">
      <span className="absolute top-1.5 right-2 text-accent"><Hooks both={both} title={say(both ? T.bothHooks : f.partner ? T.oneHook : T.soloHook)} /></span>
      <FishArt id={def.id} size={112} />
      <span className="mt-2 font-display text-lg leading-tight font-semibold">{def.name}</span>
    </button>
  );
}

export function Book(): JSX.Element {
  const f = useFishing();
  const nav = useNav();
  const open = f.spots.filter((s) => s.open).map((s) => s.spot);
  const asked = nav.query.get('spot');
  const [tab, setTab] = useState<Id>(() => (asked === ODD || open.some((s) => s.id === asked) ? asked! : open[0]?.id ?? ODD));
  // an oddity of a place that is still closed stays unmentioned
  const list: (SpeciesDef | OddityDef)[] = tab === ODD ? ODDITIES.filter((o) => open.some((s) => s.id === o.spot) || f.shelf.has(o.id)) : [...speciesAt(tab)];
  return (
    <RpgScreen title={say(T.book)} subtitle={f.partner ? say(T.bookBy) : undefined} regionId={spotOf(tab)?.regionId ?? 'pebble-harbor'} onBack={() => nav.go('/')}>
      <Tabs
        label={say(T.book)} idPrefix="fish-book" value={tab} onChange={(t: Id) => { setTab(t); nav.go(`/book?spot=${t}`, { replace: true }); }}
        tabs={[...open.map((s) => ({ value: s.id, label: s.name })), { value: ODD, label: say(T.oddities) }]}
      />
      <TabPanel idPrefix="fish-book" value={tab}>
        {f.loading ? <RpgNotice kind="loading" /> : <ul className="grid grid-cols-2 gap-3 pt-4">{list.map((def) => <li key={def.id} className="flex">{<Plate def={def} />}</li>)}</ul>}
      </TabPanel>
    </RpgScreen>
  );
}
