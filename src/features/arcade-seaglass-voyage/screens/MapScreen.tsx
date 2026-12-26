// The chart: a tall scroller with level 1 at the bottom, both boats, both partners' stars, and the way ahead.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearch } from 'wouter';
import { Sailboat } from 'lucide-react';
import { motion } from 'motion/react';
import { usePresence, type Member } from '@/core/sdk';
import { sfx, haptics } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { Button, IconButton, Screen, Sheet, Skeleton, cx, toast, type OtterMood } from '@/core/ui';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { copy } from '../content/copy';
import { useCaughtUp, useClaims, useGrants, useSeen, type Voyage } from '../data/store';
import { FOG_AHEAD, GAME_ID, OPEN_SEA } from '../logic/constants';
import { NODE_ROW, SEG_BANNER, SEG_HEIGHT, nodeXY, nodeYUp } from '../logic/chart';
import { campaignLen, chapterOf, chartLevel, isOpenSea, lastLevelOf } from '../logic/levels';
import { ChapterCard, cardShown, showCard } from './ChapterCard';
import { VoyageLog } from './VoyageLog';
import { placeName } from './level/Intro';
import { BoatArt } from './map/Boat';
import { Segment } from './map/Segment';

const NEAR = 2;                 // segments kept mounted above and below the one in view
const BOAT_SIDE = 50;
const SAIL_S = 0.7;
const NO_STAMPS: ReadonlyMap<number, number> = new Map();

export function MapScreen({ voyage }: { voyage: Voyage }) {
  const nav = useNav();
  const search = useSearch();
  const { chart, me, partner, loading } = voyage;
  const presence = usePresence();
  const calm = useCalmEffects();
  const body = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  const [inView, setInView] = useState(chapterOf(chart.unlocked));

  const len = campaignLen();
  const top = OPEN_SEA ? Math.max(len, chart.unlocked + FOG_AHEAD) : len;
  const complete = top === lastLevelOf(chapterOf(top), len);
  const height = nodeYUp(top) + NODE_ROW / 2 + (complete ? SEG_BANNER : NODE_ROW);

  useLayoutEffect(() => {
    if (!canvas) return undefined;
    const measure = (): void => setWidth(canvas.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [canvas]);

  const scrollTo = useCallback((n: number, smooth: boolean) => {
    const el = body.current;
    if (!el || !canvas) return;
    const y = canvas.offsetTop + canvas.clientHeight - nodeYUp(n);
    el.scrollTo({ top: y - el.clientHeight * 0.6, behavior: smooth && !calm ? 'smooth' : 'auto' });
  }, [canvas, calm]);

  const asked = Number(new URLSearchParams(search).get('focus'));
  const focus = Number.isInteger(asked) && asked >= 1 && asked <= top ? asked : null;
  const placed = useRef<string | null>(null);
  // Progress may still be on its way when the chart opens, so it follows the frontier until a hand is laid on it.
  const held = useRef(false);
  const hold = useCallback(() => { held.current = true; }, []);
  useLayoutEffect(() => {
    if (loading || width === 0) return;
    const want = focus !== null ? `level ${focus}` : `frontier ${chart.next}`;
    if (placed.current === want || (focus === null && held.current)) return;
    const first = placed.current === null;
    placed.current = want;
    scrollTo(focus ?? chart.next, !first);
  }, [loading, width, focus, chart.next, scrollTo]);

  const onScroll = useCallback(() => {
    const el = body.current;
    if (!el || !canvas) return;
    const yUp = canvas.offsetTop + canvas.clientHeight - (el.scrollTop + el.clientHeight * 0.6);
    setInView(Math.min(chapterOf(top), Math.max(0, Math.floor(yUp / SEG_HEIGHT))));
  }, [canvas, top]);

  // ---------- what happened since I last looked ----------
  const ready = useCaughtUp(500, 1500);
  const { seen, setSeen } = useSeen();
  const [sail, setSail] = useState<{ from: number; to: number } | null>(null);
  const [stamps, setStamps] = useState<ReadonlyMap<number, number>>(NO_STAMPS);
  const [card, setCard] = useState<number | null>(null);
  const stamped = useRef(0);
  // The pins' chimes stay on the chart: leaving it silences the ones still to come, news arriving meanwhile does not.
  const chimes = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(() => () => chimes.current.splice(0).forEach(clearTimeout), []);
  const [log, setLog] = useState(false);
  useEffect(() => {
    if (!ready || loading) return;
    const to = chart.boat.me;
    setSail((old) => {
      if (old && old.to === to) return old;
      const from = calm || to <= seen.furthest ? to : Math.max(old?.to ?? seen.furthest, to - 3);
      return { from: Math.min(from, to), to };
    });
    const known = Math.max(seen.paired, stamped.current);
    if (chart.pairedCount > known) {
      stamped.current = chart.pairedCount;
      const fresh = [...chart.marks]
        .filter(([, m]) => m.mine && m.theirs)
        .sort(([, a], [, b]) => Math.max(b.mine!.firstAt, b.theirs!.firstAt) - Math.max(a.mine!.firstAt, a.theirs!.firstAt))
        .slice(0, Math.min(3, chart.pairedCount - known));
      if (!calm) {
        setStamps(new Map(fresh.map(([n], i) => [n, fresh.length - 1 - i])));
        fresh.forEach((_, i) => chimes.current.push(setTimeout(() => { sfx.play('pearl', { volume: 0.7 }); haptics.success(); }, 450 + i * 350)));
      }
    }
    if (chart.chaptersDone > Math.max(seen.chapters, cardShown())) {
      showCard(chart.chaptersDone);
      setCard(chart.chaptersDone - 1);
    }
    setSeen({ furthest: chart.unlocked });
    // `seen` is read as it stood when the news arrived; writing it back must not replay anything.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, loading, chart.unlocked, chart.boat.me, chart.pairedCount, chart.chaptersDone, calm]);

  // Declared after the celebrations above, so "seen" is raised only once they have been set off.
  useClaims(voyage.map, ready && !loading);
  useGrants((grants) => {
    const shells = grants.filter((g) => g.moment === 'coop.win').reduce((sum, g) => sum + g.shells, 0);
    if (shells > 0) toast(`Paired together. +${shells} Shells`, { icon: '🐚', key: 'sgv-paired' });
  });

  // The Open Sea is generated ahead of time, when the phone has nothing better to do.
  useEffect(() => {
    if (!isOpenSea(chart.unlocked + 1, len)) return undefined;
    const warm = (): void => {
      chartLevel(chart.unlocked).then(() => chartLevel(chart.unlocked + 1)).catch((err: unknown) => { console.warn(`${GAME_ID}: chart ahead`, err); });
    };
    const timer = setTimeout(warm, 800);
    return () => clearTimeout(timer);
  }, [chart.unlocked, len]);

  const pick = useCallback((n: number) => {
    if (n <= chart.unlocked) { sfx.play('tap'); nav.go(`/level/${n}`); return; }
    haptics.light();
    toast(copy.locked(n - 1, partner !== null), { key: 'sgv-locked' });
  }, [chart.unlocked, nav, partner]);

  const findTurn = useRef(0);
  const findBoats = (): void => {
    hold();
    const theirs = chart.boat.partner;
    const target = findTurn.current % 2 === 1 && theirs !== null ? theirs : chart.boat.me;
    findTurn.current++;
    scrollTo(target, true);
  };

  const here = presence.online && !!presence.at?.startsWith(link(GAME_ID));
  const together = chart.boat.partner !== null && chart.boat.partner === chart.boat.me;
  const segments = useMemo(() => {
    const out: number[] = [];
    for (let c = Math.max(0, inView - NEAR); c <= Math.min(chapterOf(top), inView + NEAR); c++) out.push(c);
    return out;
  }, [inView, top]);

  return (
    <Screen
      title="The Voyage" back padded={false} tone="play" bodyRef={body} onBodyScroll={onScroll}
      headerExtra={(
        <div className="px-4 pb-2">
          <button type="button" onClick={() => setLog(true)} className="block w-full rounded-card bg-surface px-4 py-2 text-center shadow-card" data-testid="sgv-totals">
            <span className="block font-display leading-tight">{placeName(Math.min(top, inView * 12 + 1))}</span>
            <span className="text-sm text-ink-2 nums">
              You {chart.stars.me} ★{partner ? ` · ${partner.name} ${chart.stars.partner} ★ · ${chart.pairedCount} paired` : ''}
            </span>
          </button>
        </div>
      )}
      footer={(
        <div className="flex items-center gap-2">
          <Button className="flex-1" size="lg" onClick={() => nav.go(`/level/${chart.next}`)}>{copy.sailOn(chart.next)}</Button>
          <IconButton label="Find our boats" icon={Sailboat} variant="soft" onClick={findBoats} />
        </div>
      )}
    >
      <div className={cx('sgv-water mx-auto max-w-xl overflow-hidden border-b-4 border-surface bg-primary-soft pb-5', calm && 'sgv-still')} onPointerDown={hold} onWheel={hold}>
        <div className="relative isolate" ref={setCanvas} style={{ height }} data-testid="sgv-chart">
          {loading ? (
            <div className="absolute inset-x-0 bottom-8 flex flex-col-reverse items-center gap-3">
              {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} variant="circle" width={52} height={52} />)}
            </div>
          ) : width > 0 && (
            <>
              {segments.map((c) => (
                <Segment
                  key={c} chapter={c} width={width} top={top} chart={chart} me={me} partner={partner} stamps={stamps} onPick={pick}
                  height={c === chapterOf(top) ? height - c * SEG_HEIGHT : SEG_HEIGHT}
                />
              ))}
              {sail && (
                <>
                  {together && <Rope level={chart.boat.me} width={width} />}
                  <SailingBoat key={sail.to} from={sail.from} to={sail.to} width={width} side={-1} member={me} mood="happy" label="My boat" onTap={() => toast(`You are at Level ${chart.boat.me}`, { key: 'sgv-boat' })} />
                  {partner && chart.boat.partner !== null && (
                    <SailingBoat
                      key={`p${chart.boat.partner}`} from={chart.boat.partner} to={chart.boat.partner} width={width} side={1} member={partner} mood={presence.online ? 'happy' : 'sleepy'} lively={here}
                      label={`${partner.name}’s boat`} onTap={() => toast(`${partner.name} is at Level ${chart.boat.partner}`, { key: 'sgv-boat' })}
                    />
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
      <div className="h-4" aria-hidden="true" />
      <VoyageLog open={log} onClose={() => setLog(false)} voyage={voyage} />
      <Sheet open={card !== null} onClose={() => setCard(null)} label="Island charted" tone="play">
        {card !== null && <div className="pb-4"><ChapterCard chapter={card} voyage={voyage} onOnward={() => setCard(null)} /></div>}
      </Sheet>
    </Screen>
  );
}

function SailingBoat({ from, to, width, side, member, mood, lively, label, onTap }: {
  from: number; to: number; width: number; side: -1 | 1; member: Member; mood: OtterMood; lively?: boolean; label: string; onTap(): void;
}) {
  const stops = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const left = stops.map((n) => nodeXY(n, width).x + side * BOAT_SIDE);
  const bottom = stops.map((n) => nodeYUp(n) - 14);
  const travel = stops.length > 1;
  return (
    <motion.button
      type="button" aria-label={label} onClick={onTap} data-testid={side === -1 ? 'sgv-boat-mine' : 'sgv-boat-partner'}
      className="absolute z-[3] flex min-h-11 min-w-11 items-end justify-center"
      style={{ x: '-50%', left: left[left.length - 1], bottom: bottom[bottom.length - 1] }}
      initial={travel ? { left: left[0], bottom: bottom[0] } : { opacity: 0 }}
      animate={travel ? { left, bottom } : { opacity: 1 }}
      transition={travel ? { duration: SAIL_S * (stops.length - 1), ease: 'easeInOut', delay: 0.4 } : { duration: 0.25 }}
    >
      <BoatArt member={member} mood={mood} lively={lively || travel} />
    </motion.button>
  );
}

/** Two boats at one node are tied together. */
function Rope({ level, width }: { level: number; width: number }) {
  const { x } = nodeXY(level, width);
  return (
    <svg className="pointer-events-none absolute z-[3]" width={BOAT_SIDE * 2} height={24} style={{ left: x - BOAT_SIDE, bottom: nodeYUp(level) - 40 }} viewBox="0 0 100 24" aria-hidden="true">
      <path d="M18 4C34 26 66 26 82 4" fill="none" stroke="#C98F5A" strokeWidth="3.5" strokeLinecap="round" /><path d="M18 4C34 26 66 26 82 4" fill="none" stroke="#7A5236" strokeWidth="3.5" strokeDasharray="2 6" />
    </svg>
  );
}
