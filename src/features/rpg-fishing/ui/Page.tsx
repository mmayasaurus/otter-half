import { useState } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, formatDate } from '@/core/ui';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { spotOf } from '../content';
import { BUCKET_NAME, T, ZONE_NAME } from '../content/lines';
import type { Entry } from '../model';
import { say } from '../say';
import { useFishing } from '../state/useFishing';
import { FishArt, Hooks } from './FishArt';
import { Face } from './parts';
import { RemarkSheet, type PinRequest } from './RemarkSheet';

/** One page: who met it, how big it was for each of you, and where it likes to be. */
export function Page({ entry: { kind, def } }: { entry: Entry }): JSX.Element {
  const f = useFishing();
  const nav = useNav();
  const [pin, setPin] = useState<PinRequest | null>(null);
  const spot = spotOf(def.spot)!;
  const page = f.entry(def.id);
  const mine = f.hasLanded(def.id);
  const both = f.both(def.id);
  // mine first, always: the order says nothing about size
  const lines = page?.lines.toSorted((a, b) => Number(b.by === f.me.id) - Number(a.by === f.me.id)) ?? [];
  const isOpen = f.spots.some((s) => s.open && s.spot.id === spot.id);
  return (
    <RpgScreen title={page ? def.name : say(T.notMet)} subtitle={spot.name} regionId={spot.regionId} onBack={() => nav.go(`/book?spot=${kind === 'oddity' ? 'oddities' : spot.id}`)}>
      {f.loading ? <RpgNotice kind="loading" /> : (
        <div className="flex flex-col gap-4">
          <Card className="relative flex flex-col items-center text-center">
            {page && <span className="absolute top-3 right-3 text-accent"><Hooks both={both} size={36} title={say(both ? T.bothHooks : f.partner ? T.oneHook : T.soloHook)} /></span>}
            <div className="flex w-full justify-center rounded-control px-2 pt-5 pb-3"><FishArt id={def.id} size={240} silhouette={!page} title={page ? def.name : say(T.notMet)} /></div>
            <h2 className="font-display text-2xl leading-tight font-semibold">{page ? def.name : say(T.nobody)}</h2>
            <p className="mt-1 max-w-xs leading-snug text-ink-2">{page ? def.desc : def.hint}</p>
          </Card>
          {page && (
            <Card className="flex flex-col gap-3">
              <p className="leading-snug font-bold">{say(T.firstBy, { hero: f.nameOf(page.first.by), date: formatDate(page.first.firstAt) })}</p>
              <ul className="flex flex-col gap-2.5">
                {lines.map((x) => (
                  <li key={x.by} className="flex items-center gap-3">
                    <Face look={f.lookOf(x.by)} name={f.nameOf(x.by)} size={44} />
                    <span className="min-w-0 flex-1 truncate font-bold">{f.nameOf(x.by) || say(T.someone)}</span>
                    <span className="nums shrink-0 text-ink-2">{x.mm === null ? say(T.landedIt) : say(T.best, { size: f.settings.size(x.mm) })}</span>
                  </li>
                ))}
              </ul>
              {!mine && <p className="text-ink-2">{say(T.onlyThem, { hero: f.nameOf(page.first.by) })}</p>}
            </Card>
          )}
          {page && (
            <p className="px-1 leading-relaxed text-ink-2">
              {kind === 'fish' ? [say(T.where, { spot: spot.name }), say(T.water, { zone: ZONE_NAME[def.zone].toLowerCase() }), say(T.liveliest, { time: BUCKET_NAME[def.time] })].join(' ') : say(T.whereOdd, { spot: spot.name })}
            </p>
          )}
          {mine && <Button size="lg" block onClick={() => setPin({ species: def.id, mm: f.myBest(def.id) })}>{say(kind === 'fish' ? T.pinBest : T.pinThis)}</Button>}
          {!mine && isOpen && <Button size="lg" block variant="secondary" onClick={() => nav.go(`/spot/${spot.id}`)}>{say(T.goThere, { spot: spot.name })}</Button>}
        </div>
      )}
      <RemarkSheet pin={pin} onClose={() => setPin(null)} />
    </RpgScreen>
  );
}
