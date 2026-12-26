// The chart screen: strip, chart or list, dock, and every sheet that opens from them.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { go, useNav } from '@/core/nav';
import { getPref, setPref, usePref } from '@/core/prefs';
import { useChannel } from '@/core/sdk';
import { Button, Chip, IconButton, Menu, SegmentedControl, confirmDialog, toast } from '@/core/ui';
import { RegionBackdrop } from '@/kits/rpg-art-world';
import { rpg, rpgLinks, useItems } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen, fmt } from '@/kits/rpg-ui';
import { keepSeen, receiptOf, rememberKit, settleRegroup, settleTrip, sweep } from '../data';
import { LANE_X, laneLabels, rowNow, rowsOf } from '../logic/map';
import { sinceLast } from '../logic/since';
import type { Look, SinceLine } from '../logic/since';
import { total } from '../logic/supplies';
import { isOpen, isUnread, reachedRow } from '../logic/waymarks';
import { PREFS, useOnMap } from '../road';
import type { Road } from '../road';
import { SINCE, say } from '../strings';
import { useOpening } from '../useOpening';
import { ChartIcon, FlagIcon, ListIcon, tellError } from './bits';
import { Chart, markerAt } from './Chart';
import { Dock } from './Dock';
import { MapList } from './MapList';
import { NodeCard } from './NodeCard';
import type { NodeSheet } from './NodeCard';
import { PartySheet, PartyStrip, useSupplyNews } from './PartyStrip';
import { MarkList } from './Waymarks';
import { PocketSheet } from './Pockets';

const NO_LOOKS: Record<string, Look> = {};
const LOOKS_MAX = 8;

/** Runs what follows a stop: on opening the map, when a run ends, and when the signal is back. */
function useSettling(road: Road): void {
  const { exp, deps, ready, online, ch, upTo } = road;
  const busy = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(road);
  useEffect(() => { latest.current = road; }, [road]);
  const arriving = useRef(true);
  const title = ch?.title;
  const locked = road.picks.bothLocked;
  useEffect(() => {
    if (!ready || !online) return;
    // one after the other, each with what is true by then
    busy.current = busy.current.then(async () => {
      const first = arriving.current;
      arriving.current = false;
      await settleTrip(deps, exp.id, { picks: latest.current.picksNow(), arriving: first, ...(title ? { chapterTitle: title } : {}) });
    }).catch(tellError);
  }, [ready, online, deps, exp.id, exp.openRunId, exp.status, title, locked]);
  useEffect(() => { if (ready) keepSeen(deps, exp.id, upTo).catch(tellError); }, [ready, deps, exp.id, upTo]);

  const items = useItems({});
  useEffect(() => { if (ready) rememberKit(deps, items).catch(tellError); }, [ready, deps, items]);
  useEffect(() => { if (ready && online) sweep(deps).catch(tellError); }, [ready, online, deps]);
}

function useSince(road: Road): { lines: SinceLine[]; close(): void } {
  const { exp, ready, me, marks, deps, runs, paired, theirName } = road;
  const unread = marks.filter((m) => isUnread(m, me)).length;
  const [lines, setLines] = useState<SinceLine[] | null>(null);
  if (ready && lines === null) {
    const before = getPref<Record<string, Look>>(PREFS.looks, NO_LOOKS)[exp.id];
    setLines(sinceLast({ before, exp, me, partnerName: paired ? theirName : '', runs, receiptOf: (id) => receiptOf(deps, id), unread }));
  }
  const told = lines !== null;
  useEffect(() => {
    if (!told) return;
    const looks = getPref<Record<string, Look>>(PREFS.looks, NO_LOOKS);
    const { [exp.id]: _, ...rest } = looks;
    setPref(PREFS.looks, Object.fromEntries([...Object.entries(rest), [exp.id, { stops: exp.path.length, done: exp.status === 'done', marks: unread }]].slice(-LOOKS_MAX)));
  }, [told, exp.id, exp.path.length, exp.status, unread]);
  return { lines: lines ?? [], close: () => setLines([]) };
}

/** Which card the partner is reading right now. Never while a fork is open, where it would give a pick away. */
function usePeek(road: Road, sheet: NodeSheet | null): string | null {
  const [peek, setPeek] = useState<string | null>(null);
  const send = useChannel<{ exp: string; node: string | null }>('rpg-expedition.look', (m) => { if (m.exp === road.exp.id) setPeek(m.node); });
  const quiet = road.ways.length > 1 && !road.exp.openRunId;
  const node = !quiet && road.partnerOnMap ? sheet?.id ?? null : null;
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (last.current === node) return;
    last.current = node;
    send({ exp: road.exp.id, node });
  }, [node, road.exp.id, send]);
  return quiet || !road.partnerOnMap ? null : peek;
}

/** Notes that open on arrival unfold by themselves, on both phones. */
function useArrivals(road: Road): string | null {
  const { marks, me, exp, revealing } = road;
  const row = reachedRow(exp);
  const due = marks.find((m) => m.onArrival && isUnread(m, me) && isOpen(m, me, row));
  return revealing ? null : due?.nodeId ?? null;
}

export function MapScreen({ road, other, unrolls }: { road: Road; other: string | null; unrolls: boolean }): JSX.Element {
  const { exp, online, ch } = road;
  const nav = useNav();
  const calm = useReducedMotion();
  const [asList, setAsList] = usePref<boolean>(PREFS.list, false);
  const [sheet, setSheet] = useState<NodeSheet | null>(null);
  const [party, setParty] = useState(false);
  const [notes, setNotes] = useState(false);
  const [pockets, setPockets] = useState(false);
  const [said, announce] = useState('');
  const [away, setAway] = useState(false);
  const [unroll] = useState(() => unrolls && !calm);
  const area = useRef<HTMLDivElement>(null);
  const since = useSince(road);
  const peek = usePeek(road, sheet);
  useSettling(road);
  useOnMap(exp.id);
  useSupplyNews(road);
  useEffect(() => { if (unroll) sfx.play('slide'); }, [unroll]);

  const due = useArrivals(road);
  const opening = useOpening(road, announce, due !== null || sheet !== null);
  const shown = useRef(new Set<string>());
  useEffect(() => {
    if (!due || sheet || shown.current.has(due)) return;
    shown.current.add(due);
    setSheet({ id: due, write: false });
  }, [due, sheet]);

  // the pair at 65 percent of the height, on opening and whenever it moves
  const { point, node: at } = markerAt(road);
  const target = useCallback((el: HTMLDivElement): number => el.scrollHeight - point.up - el.clientHeight * 0.65, [point.up]);
  const opened = useRef(false);
  const gliding = useRef<{ until: number; to: (el: HTMLDivElement) => number }>({ until: 0, to: () => 0 });
  useLayoutEffect(() => {
    const el = area.current;
    if (!el || asList) return;
    el.scrollTo({ top: target(el), behavior: opened.current && !calm ? 'smooth' : 'instant' });
    gliding.current = { until: Date.now() + 700, to: target };
    opened.current = true;
  }, [target, at, asList, calm]);
  // the dock changes height: keep the pair where it was
  useEffect(() => {
    const el = area.current;
    if (!el || asList) return;
    let height = el.clientHeight;
    const watch = new ResizeObserver(() => {
      // a jump would cut short the glide to where the pair is going: aim it again instead
      if (Date.now() < gliding.current.until) el.scrollTo({ top: gliding.current.to(el), behavior: calm ? 'instant' : 'smooth' });
      else el.scrollTop += (height - el.clientHeight) * 0.65;
      height = el.clientHeight;
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [asList, calm]);
  const onScroll = (): void => {
    const el = area.current;
    if (!el || asList) return;
    const y = el.scrollHeight - point.up - el.scrollTop;
    setAway(y < 0 || y > el.clientHeight + 40);
  };

  const unread = road.marks.filter((m) => isUnread(m, road.me)).length;
  const packed = road.trip.packed[road.me];
  const canPack = exp.status === 'active' && exp.openNodeId !== exp.map.finale && exp.path.length > 0 && !(packed && (total(packed.counts) > 0 || packed.state === 'loading'));
  const [later, setLater] = usePref<string>(PREFS.pockets, '');
  const early = (): void => {
    void confirmDialog({ title: say('map.early.title'), body: say('map.early.body'), confirmLabel: say('map.early'), cancelLabel: say('map.early.stay') })
      .then((yes) => (yes ? rpg.leaveExpedition(exp.id) : undefined)).catch(tellError);
  };
  const onward = (): void => {
    road.onward();
    // moving on is walking away from the Kettle, also for a phone that had the map open the whole time
    settleRegroup(road.deps, exp.id).then((tide) => { if (tide) toast(say('dock.tide'), { key: 'supplies' }); }, tellError);
  };
  const lanes = useMemo(() => laneLabels(exp.map), [exp.map]);
  const openNode = (id: string): void => setSheet({ id, write: false });

  return (
    <RpgScreen
      title={road.title} subtitle={road.subtitle} regionId={ch?.regionId ?? exp.chapterId} back={rpgLinks.hub()} steps={road.steps} party={road.view}
      {...(road.names ? { names: road.names } : {})} scroll={false} padded={false}
      actions={(
          <Menu
            label={say('map.menu')} items={[
              { label: say(asList ? 'map.chart' : 'map.list'), icon: asList ? <ChartIcon /> : <ListIcon />, onSelect: () => setAsList(!asList) },
              { label: say('map.brief'), onSelect: () => nav.go(`/e/${exp.id}/brief`) },
              exp.kind === 'far' && exp.status === 'active' && { label: say('map.early'), disabled: !online, onSelect: early },
            ]}
          />
      )}
      footer={<Dock road={road} opening={opening} onNode={openNode} onWaymark={() => setSheet({ id: exp.openNodeId ?? road.ways[0]?.id ?? exp.map.finale, write: true })} onOnward={onward} announce={announce} />}
      banner={online ? undefined : <p role="status" className="bg-surface-2 px-4 py-2 text-center text-sm font-semibold">{say('offline.banner')}</p>}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <PartyStrip road={road} onOpen={() => setParty(true)} />
        {other && (
          <div className="flex-none border-b border-line bg-surface px-4 py-2">
            <SegmentedControl<'story' | 'far'>
              label={say('switch.label')} size="sm" options={[{ value: 'story', label: say('switch.story') }, { value: 'far', label: say('switch.far') }]}
              value={exp.kind === 'far' ? 'far' : 'story'} onChange={(v) => { if ((v === 'far') !== (exp.kind === 'far')) nav.go(`/e/${other}`, { replace: true }); }}
            />
          </div>
        )}
        {road.content === 'missing' && <RpgNotice kind="missing-chapter" compact onAction={() => go(rpgLinks.hub())} />}
        {lanes.length > 0 && !asList && (
          <div className="flex-none border-b border-line bg-surface" data-testid="lanes">
            <div className="relative mx-auto h-6 w-full max-w-[430px]">
              {lanes.map((name, i) => name && <span key={name} className="absolute top-1/2 -translate-1/2 text-xs font-bold tracking-wide whitespace-nowrap text-ink-2 [font-variant-caps:all-small-caps]" style={{ left: `${LANE_X[i]}%` }}>{name}</span>)}
            </div>
          </div>
        )}
        <div className="relative isolate min-h-0 flex-1 overflow-hidden">
          <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true"><RegionBackdrop regionId={ch?.regionId ?? exp.chapterId} variant="map" decorative still /></div>
          <div
            ref={area} onScroll={onScroll} data-testid="road" className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain" role="group"
            aria-label={say('map.label', { n: rowNow(exp) + 1, total: rowsOf(exp.map) })}
          >
            {asList ? <MapList road={road} onOpen={openNode} /> : <Chart road={road} onOpen={openNode} unroll={unroll} peek={peek} />}
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-2 p-2">
            {since.lines.length > 0 && (
              <div data-testid="since" className="exp-rise pointer-events-auto flex w-full max-w-md items-start gap-2 rounded-card bg-surface p-3 shadow-pop">
                <div className="min-w-0 flex-1 text-sm leading-snug">
                  <p className="font-bold">{say('since.title')}</p>
                  {since.lines.map((l) => <p key={l.id}>{fmt(SINCE[l.id], l.v)}</p>)}
                </div>
                <Button size="sm" variant="secondary" onClick={since.close}>{say('since.close')}</Button>
              </div>
            )}
            {canPack && later !== exp.id && since.lines.length === 0 && (
              <span className="pointer-events-auto rounded-pill bg-surface shadow-card">
                <Chip onClick={() => setPockets(true)} onRemove={() => setLater(exp.id)} removeLabel={say('since.close')}>{`${say('map.pockets')} · ${say('map.pack')}`}</Chip>
              </span>
            )}
          </div>
          <span className="absolute right-3 bottom-3 rounded-pill bg-surface shadow-card">
            <IconButton label={say('map.marks')} icon={<FlagIcon size={22} />} onClick={() => setNotes(true)} {...(unread ? { badge: unread } : {})} />
          </span>
          {away && !asList && (
            <Button
              className="exp-rise absolute! bottom-3 left-1/2 -translate-x-1/2" size="sm" variant="secondary"
              onClick={() => { const el = area.current; if (el) el.scrollTo({ top: target(el), behavior: calm ? 'instant' : 'smooth' }); }}
            >{say('map.back')}</Button>
          )}
        </div>
      </div>
      <p className="oh-sr" role="status" aria-live="polite">{said}</p>
      <NodeCard road={road} opening={opening} sheet={sheet} setSheet={setSheet} />
      <PartySheet road={road} open={party} onClose={() => setParty(false)} />
      <MarkList road={road} open={notes} onClose={() => setNotes(false)} onNode={(id) => { setNotes(false); setSheet({ id, write: true }); }} />
      <PocketSheet road={road} open={pockets} onClose={() => setPockets(false)} />
    </RpgScreen>
  );
}
