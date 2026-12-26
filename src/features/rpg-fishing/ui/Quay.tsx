// The way in: two pegs, the places to sit, and the day's crate.
import { useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { BookOpen, Settings } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Badge, Button, Card, cx, IconButton, Section } from '@/core/ui';
import { MaterialIcon } from '@/kits/rpg-art';
import { FrayMascot, RegionBackdrop, REGION_LABELS } from '@/kits/rpg-art-world';
import { rpgLinks } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { entryOf, speciesAt } from '../content';
import { remarkOf, T } from '../content/lines';
import { bucketOf, livelyNow } from '../logic/cast';
import { PARCELS } from '../logic/tuning';
import type { SpotDef } from '../model';
import { say } from '../say';
import { useFishing, type Person } from '../state/useFishing';
import { FishArt } from './FishArt';
import './fishing.css';
import { Face, Quote, useMaterialName } from './parts';
import { SettingsSheet } from './SettingsSheet';

const Nail = (): JSX.Element => <span aria-hidden="true" className="absolute top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full border-2 border-ink bg-warn" />;
const PEG = 'relative flex min-h-44 w-full flex-1 flex-col items-center rounded-card border px-2.5 pt-6 pb-2.5 text-ink';

function Peg({ person, mine }: { person: Person; mine: boolean }): JSX.Element {
  const f = useFishing();
  const nav = useNav();
  const pin = f.tackleOf(person.id)?.pin;
  const fish = pin ? entryOf(pin.species) : undefined;
  const remark = pin ? remarkOf(pin.remark) : undefined;
  const name = say(T.pegOf, { hero: person.name });
  const whose = <span className="flex max-w-full items-center gap-1.5 pt-1.5 text-sm font-bold text-ink-2"><Face look={person.look} name={person.name} size={26} /><span className="truncate">{person.name}</span></span>;
  if (!pin || !fish) {
    return mine
      ? <button type="button" aria-label={`${name}. ${say(T.pegEmpty)}`} onClick={() => nav.go('/book')} className={cx(PEG, 'border-2 border-dashed border-line-strong bg-surface-2')}><Nail /><span className="my-auto px-1 text-center leading-snug font-bold text-primary">{say(T.pegEmpty)}</span>{whose}</button>
      : <div role="group" aria-label={name} className={cx(PEG, 'border-2 border-dashed border-line-strong bg-surface-2')}><Nail /><span className="my-auto px-1 text-center leading-snug text-ink-2">{say(T.pegQuiet)}</span>{whose}</div>;
  }
  return (
    <button type="button" aria-label={`${name}: ${fish.def.name}`} data-testid={mine ? 'my-peg' : 'their-peg'} onClick={() => nav.go(`/book/${pin.species}`)} className={cx(PEG, 'border-line bg-surface shadow-card')}>
      <Nail />
      <span className="fish-peg flex w-full flex-col items-center"><FishArt id={pin.species} size={100} /></span>
      <span className="mt-1 text-center leading-tight font-bold">{fish.def.name}</span>
      {pin.mm !== null && <span className="nums text-sm text-ink-2">{f.settings.size(pin.mm)}</span>}
      {remark && <Quote className="mt-1.5 mb-auto text-[0.95rem]">{remark}</Quote>}
      {whose}
    </button>
  );
}
function Pegs(): JSX.Element {
  const f = useFishing();
  return (
    <Section title={say(T.pegs)}>
      <div className="relative">
        <span aria-hidden="true" className="absolute inset-x-0 top-2.5 h-1.5 rounded-full border border-ink/40 bg-[repeating-linear-gradient(60deg,#D9B679_0_6px,#A97F48_6px_9px)]" />
        <div className="relative flex items-stretch gap-3 px-1">
          <div className="flex min-w-0 flex-1"><Peg person={f.me} mine /></div>
          <div className="flex min-w-0 flex-1">
            {f.partner ? <Peg person={f.partner} mine={false} /> : (
              <div className={cx(PEG, 'border-2 border-dashed border-line-strong bg-surface-2')}><Nail /><span className="my-auto"><FrayMascot mood="asleep" size={84} /></span><span className="text-center text-sm font-bold text-ink-2">{say(T.pegFray)}</span></div>
            )}
          </div>
        </div>
      </div>
    </Section>
  );
}

function SpotCard({ spot, open, first }: { spot: SpotDef; open: boolean; first: boolean }): JSX.Element {
  const f = useFishing();
  const nav = useNav();
  const island = REGION_LABELS[spot.regionId as keyof typeof REGION_LABELS] ?? spot.regionId;
  const here = speciesAt(spot.id);
  const bucket = bucketOf(new Date(now()).getHours());
  const lively = open ? here.filter((s) => f.shelf.has(s.id) && livelyNow(s, bucket)).slice(0, 2) : [];
  const inside: ReactNode = (
    <>
      <span className={cx('relative block h-28 w-full overflow-hidden rounded-t-[inherit]', !open && 'opacity-55 grayscale')}>
        {/* a window on the horizon: the whole scene is taller than the card */}
        <span className="absolute inset-x-0 -top-17 block h-60"><RegionBackdrop regionId={spot.regionId} variant="scene" still /></span>
        {open && !first && <span className="absolute top-2 right-2"><Badge tone="neutral">{say(T.met, { n: f.met(spot.id), m: here.length })}</Badge></span>}
      </span>
      <span className="block px-4 pt-2.5 pb-3">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-display text-xl leading-tight font-semibold">{spot.name}</span><span className="text-sm font-bold text-ink-2">{island}</span>
        </span>
        <span className="mt-0.5 block leading-snug text-ink-2">{open ? spot.blurb : say(T.opensWhen, { island })}</span>
        {lively.length > 0 && <span className="mt-2 inline-block rounded-full bg-shell-soft px-3 py-0.5 text-sm font-bold text-ink">{lively.length > 1 ? say(T.livelyTwo, { a: lively[0]!.name, b: lively[1]!.name }) : say(T.lively, { a: lively[0]!.name })}</span>}
      </span>
    </>
  );
  const sit = (): void => nav.go(`/spot/${spot.id}`);
  if (!open) return <div className="overflow-hidden rounded-card border border-line bg-surface-2 text-ink">{inside}</div>;
  if (first) return <Card padded={false} className="overflow-hidden">{inside}<div className="px-4 pb-4"><Button size="lg" block onClick={sit}>{say(T.firstCast)}</Button></div></Card>;
  return <button type="button" onClick={sit} className="block w-full overflow-hidden rounded-card border border-line bg-surface text-left text-ink shadow-card transition-transform active:translate-y-0.5">{inside}</button>;
}

function Crate(): JSX.Element {
  const f = useFishing();
  const material = useMaterialName();
  const parcels = f.crate?.parcels ?? {};
  const filled = PARCELS.filter((p) => parcels[p.k]);
  const waiting = !f.online && filled.some((p) => !f.crate?.settled[p.k]);
  const line = waiting ? T.crateOffline : [T.crateStart, T.crateOne, T.crateTwo, T.crateFull][filled.length]!;
  return (
    <Section title={say(T.crate)}>
      <div className="rounded-card border-2 border-[#8A6440] bg-[repeating-linear-gradient(180deg,#C79C68_0_2.6rem,#B1844F_2.6rem_2.75rem)] p-2.5 shadow-card" data-testid="crate">
        <ul className="flex gap-2.5">
          {PARCELS.map(({ k, at }) => {
            const parcel = parcels[k];
            const [id, n] = Object.entries(parcel?.mats ?? {})[0] ?? [];
            return (
              <li key={k} className={cx('grid min-h-24 min-w-0 flex-1 place-items-center content-center gap-0.5 rounded-control px-1 py-1.5 text-center', parcel ? 'bg-surface text-ink' : 'border-2 border-dashed border-[#4F3620] bg-[#F4E3C4]/70 text-[#3A2817]')}>
                {id && n
                  ? <><MaterialIcon id={id} size={36} /><span className="text-sm leading-tight font-bold">{say(T.item, { n, thing: material(id) })}</span></>
                  : <span className="text-sm leading-tight font-bold">{say(T.crateSlot, { n: at })}</span>}
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-2 text-center leading-snug text-ink-2">{say(line)}</p>
    </Section>
  );
}

export function Quay(): JSX.Element {
  const f = useFishing();
  const nav = useNav();
  const [open, setOpen] = useState(false);
  const spots = f.nothingYet ? f.spots.toSorted((a, b) => Number(b.open) - Number(a.open)) : f.spots;
  return (
    <RpgScreen
      title={say(T.title)} subtitle={say(T.tagline)} regionId="pebble-harbor" back={rpgLinks.hub()}
      actions={<><IconButton label={say(T.bookButton)} icon={BookOpen} onClick={() => nav.go('/book')} /><IconButton label={say(T.settingsButton)} icon={Settings} onClick={() => setOpen(true)} /></>}
    >
      {f.loading ? <RpgNotice kind="loading" /> : (
        <div className="flex flex-col gap-5">
          {!f.nothingYet && <Pegs />}
          <Section title={say(T.spots)}>
            <div className="flex flex-col gap-3">{spots.map((s, i) => <SpotCard key={s.spot.id} {...s} first={f.nothingYet && i === 0} />)}</div>
          </Section>
          {!f.nothingYet && <Crate />}
        </div>
      )}
      <SettingsSheet open={open} onClose={() => setOpen(false)} />
    </RpgScreen>
  );
}
