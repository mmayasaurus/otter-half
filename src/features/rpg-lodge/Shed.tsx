// The main screen: Marigold, the scene, what is on the door, who is in, and the six stations.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { Button, Card, ListRow, ProgressBar, Section } from '@/core/ui';
import { FrayMascot, NpcPortrait, RopewalkScene } from '@/kits/rpg-art-world';
import { rpgLinks } from '@/kits/rpg-save';
import { RpgNotice } from '@/kits/rpg-ui';
import { errandById } from './adapters';
import { CoatPeg, DocketGlyph, LodgerPortrait, Pips, STATION_ICON } from './bits';
import { MARIGOLD, MUG_LINE } from './chatter';
import { DoorRow } from './Errands';
import { useLodge } from './lodge';
import { marigoldIndex, payloadOf, poolFor, stationOrder, utcDay } from './model';
import type { Lodger, StationView } from './model';
import { lodgerNews } from './seen';
import { T, countWord, say } from './strings';

/** Whoever moved in since I last looked: said for the length of this visit, then remembered. */
function useArrivals(): { arrivals: Lodger[]; firstMug: boolean } {
  const { seen, lodgers, mark } = useLodge();
  const [arrivals, setArrivals] = useState<Lodger[]>([]);
  const [firstMug, setFirstMug] = useState(false);
  const news = lodgerNews(seen, lodgers);
  useEffect(() => {
    if (!news.length) return;
    // this may run again before the mark has come round: nobody arrives twice, and nothing renders for it
    setArrivals((was) => {
      const fresh = news.filter((l) => !was.some((w) => w.chapterId === l.chapterId));
      return fresh.length ? [...fresh, ...was] : was;
    });
    if (seen && Object.keys(seen.lodgers).length === 0) setFirstMug(true);
    mark({ lodgers: Object.fromEntries(news.map((l) => [l.chapterId, 1 as const])) });
  });
  return { arrivals, firstMug };
}

function Marigold(): ReactNode {
  const { pick, builtNews, unread, party, campaign, at, meId } = useLodge();
  const { arrivals, firstMug } = useArrivals();
  const pool = poolFor({ bunk: pick !== null, built: builtNews, docket: unread.length > 0, both: party.partnerHere });
  const lines = MARIGOLD[pool];
  const line = firstMug ? MUG_LINE : lines[marigoldIndex(campaign.seed, utcDay(at), meId, lines.length)]!;
  return (
    <div className="flex items-start gap-3">
      <NpcPortrait npcId="marigold-bilge" size={40} decorative />
      <div className="min-w-0 flex-1 rounded-card rounded-tl-md bg-surface px-3.5 py-2.5 shadow-card">
        <p className="leading-snug font-semibold">{line}</p>
        {arrivals.map((l) => <p key={l.chapterId} className="mt-1 text-sm leading-snug text-ink-2">{say(T.arrival, { lodger: l.name })}</p>)}
      </div>
    </div>
  );
}

const PINNED = 3;
function OnTheDoor(): ReactNode {
  const nav = useNav();
  const { unread, index, nameOf } = useLodge();
  if (!unread.length) return null;
  const more = unread.length - PINNED;
  return (
    <Section className="mt-0" title={say(T.doorTitle)}>
      <div className="flex flex-col gap-2">
        {unread.slice(0, PINNED).map((t) => {
          const name = errandById(index, payloadOf(t).errandId)?.name;
          return (
            <div key={t.id} className="lodge-pin">
              <Card padded={false} tone="shell">
                <ListRow
                  clamp={false} leading={<DocketGlyph />} title={name ? say(T.docketCard, { errand: name }) : say(T.docketOf)}
                  subtitle={say(T.docketFrom, { hero: nameOf(t.ownerId) })} onClick={() => nav.go(`/docket/${t.id}`)}
                />
              </Card>
            </div>
          );
        })}
        {more > 0 && <Button variant="ghost" size="sm" onClick={() => nav.go(`/docket/${unread.at(-1)!.id}`)}>{say(T.docketsMore, { n: more })}</Button>}
      </div>
    </Section>
  );
}

function AtTheDoor(): ReactNode {
  const { rows, party, seen } = useLodge();
  const out = rows.some((r) => r.mine && r.s === 'out');
  return (
    <Section className="mt-0" title={say(T.crewTitle)}>
      <Card padded="sm">
        <ul className="flex flex-col divide-y divide-line">
          {!party.me && (
            <li className="flex items-center gap-3 py-2">
              <CoatPeg />
              <div className="min-w-0 flex-1">
                <p className="mb-2 leading-snug text-ink-2">{say(T.makeTenderBody)}</p>
                <Button size="sm" onClick={() => go(rpgLinks.hero())}>{say(T.makeTender)}</Button>
              </div>
            </li>
          )}
          {rows.map((r) => <DoorRow key={`${r.ownerId}-${r.slot}`} row={r} />)}
          {!party.partner && (
            <li className="flex items-center gap-3 py-2">
              <CoatPeg><FrayMascot mood="bouncy" size={32} decorative /></CoatPeg>
              <div className="min-w-0 flex-1 leading-snug">
                <p className="font-bold">{say(T.frayName)}</p>
                <p className="text-sm text-ink-2">{say(T.frayPeg)}</p>
              </div>
            </li>
          )}
        </ul>
        {out && !seen?.sentOne && <p className="px-1 pt-2 text-sm text-ink-2">{say(T.hint)}</p>}
      </Card>
    </Section>
  );
}

function BunkCard(): ReactNode {
  const nav = useNav();
  const { pick, index } = useLodge();
  if (!pick) return null;
  const n = pick.options.length;
  return (
    <Card tone="together">
      <div className="flex items-center gap-3">
        <div className="flex flex-none -space-x-3">{pick.options.map((o) => <LodgerPortrait key={o.id} who={o} index={index} size={44} />)}</div>
        <div className="min-w-0 flex-1">
          <p className="mb-2 leading-snug font-semibold">{n === 1 ? say(T.bunkCardOne) : say(T.bunkCard, { count: countWord(n) })}</p>
          <Button size="sm" onClick={() => nav.go(`/bunk/${pick.chapterId}`)}>{say(T.bunkCardGo)}</Button>
        </div>
      </div>
    </Card>
  );
}

function StationRow({ view }: { view: StationView }): ReactNode {
  const nav = useNav();
  const Icon = STATION_ICON[view.id];
  return (
    <button type="button" className="flex w-full items-start gap-3 rounded-control px-2 py-3 text-left active:bg-surface-2" onClick={() => nav.go(`/s/${view.id}`)}>
      <span className="grid size-11 flex-none place-items-center rounded-control bg-adventure-soft text-ink" aria-hidden="true"><Icon size={22} strokeWidth={2.4} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
          <span className="font-display text-base leading-tight font-semibold">{view.name}</span>
          <span className="flex items-center gap-2 text-sm font-bold text-ink-2"><Pips level={view.level} />{say(T.level, { n: view.level })}</span>
        </span>
        {view.next && <ProgressBar className="my-1.5" size="sm" value={view.next.pct} max={100} label={say(T.progressLabel, { station: view.name, n: view.next.level })} />}
        <span className="block text-sm leading-snug text-ink-2">{view.next ? say(T.nextGives, { gives: view.next.gives }) : say(T.topLine)}</span>
      </span>
    </button>
  );
}

/** One polite sentence when something is pinned up or finished while the shed is open. */
function Told(): ReactNode {
  const { unread, stations, levels } = useLodge();
  const [text, setText] = useState('');
  const count = useRef(unread.length);
  const last = useRef(levels);
  useEffect(() => {
    if (unread.length > count.current) setText(say(T.docketTold));
    count.current = unread.length;
  }, [unread.length]);
  useEffect(() => {
    const up = stations?.find((s) => levels[s.id] > last.current[s.id]);
    if (up) setText(say(T.leveledTold, { station: up.name, n: up.level }));
    last.current = levels;
  }, [levels, stations]);
  return <p className="oh-sr" aria-live="polite">{text}</p>;
}

export function Shed(): ReactNode {
  const nav = useNav();
  const { levels, seats, stations, core, packs, index, online, lodgers, plaques } = useLodge();
  const guests = useMemo(() => seats.map((l) => l.art), [seats]);
  const ordered = useMemo(() => (stations ? stationOrder(stations) : null), [stations]);
  const failed = core.status === 'missing' && !index;
  return (
    <div className="flex flex-col gap-5 pb-6">
      {!online && <p className="rounded-control bg-surface-2 px-3.5 py-2.5 text-sm leading-snug font-semibold text-ink-2" role="status">{say(T.offline)}</p>}
      <Marigold />
      <div className="overflow-hidden rounded-card shadow-card">
        <RopewalkScene
          stations={levels} guests={guests} onStation={(id) => nav.go(`/s/${id}`)}
          onGuest={(art) => { const who = seats.find((l) => l.art === art); if (who) nav.go(`/lodgers/${who.id}`); }}
        />
      </div>
      {failed ? <RpgNotice kind={core.reason === 'offline' ? 'offline' : 'error'} onRetry={core.retry} />
        : !index ? <RpgNotice kind="loading" />
          : (
            <>
              {packs.status === 'missing' && <RpgNotice compact kind={packs.reason === 'offline' ? 'offline' : 'error'} onRetry={packs.retry} />}
              <OnTheDoor />
              <AtTheDoor />
              <BunkCard />
              <Section className="mt-0" title={say(T.stationsTitle)}>
                <Card padded="sm">
                  {ordered
                    ? <ul className="flex flex-col divide-y divide-line">{ordered.map((v) => <li key={v.id}><StationRow view={v} /></li>)}</ul>
                    : <p className="px-1 py-2 text-ink-2">{say(T.noPlans)}</p>}
                </Card>
              </Section>
            </>
          )}
      {(lodgers.length > 0 || plaques.length > 0) && (
        <div className="flex flex-wrap justify-center gap-2">
          {lodgers.length > 0 && <Button variant="ghost" onClick={() => nav.go('/lodgers')}>{say(T.lodgersLink)}</Button>}
          {plaques.length > 0 && <Button variant="ghost" onClick={() => nav.go('/beam')}>{say(T.beamLink)}</Button>}
        </div>
      )}
      <Told />
    </div>
  );
}
