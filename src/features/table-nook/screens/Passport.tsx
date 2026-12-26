// One stamp for every game the two of us have finished together.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, shake, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { EmptyState, PartnerGate, Section, Skeleton, cx, formatDate } from '@/core/ui';
import type { CatalogEntry } from '@/kits/table-core-kit';
import { THUNKS_PER_VISIT } from '../config';
import { EMPTY } from '../content/copy';
import { stampArt } from '../content/stamps';
import { markStampsSeen } from '../data/picks';
import { useHub } from '../data/useHub';
import { tiltOf, unseenStamps } from '../logic/passport';
import { PawCrest } from '../parts/glyphs';
import { StampArt, StampSlot } from '../parts/StampArt';
import { Unread } from '../parts/Unread';

const PAGES: { family: CatalogEntry['family']; title: string }[] = [
  { family: 'board', title: 'Boards' }, { family: 'hands', title: 'Cards and tiles' }, { family: 'dice', title: 'Dice' },
];
/** Time between two arrivals, and from a stamp's start to its landing. */
const GAP_S = 0.75;
const FALL_S = 0.26;
const FLECKS = [[-46, -20], [44, -30], [-38, 34], [50, 18], [-8, -52], [16, 50]] as const;

/** A stamp date always carries its year. */
export const stampDate = (ts: number): string => formatDate(ts, 0);

function Cover({ count, of }: { count: number; of: number }) {
  return (
    <div className="relative overflow-hidden rounded-card bg-primary px-5 py-6 text-primary-ink shadow-card" data-testid="cover" data-stamps={count}>
      <svg viewBox="0 0 340 120" preserveAspectRatio="none" className="absolute inset-0 size-full opacity-25" aria-hidden="true" fill="none" stroke="currentColor">
        <path d="M14 0v120" strokeWidth="1.5" strokeDasharray="5 5" />
        <path d="M24 10h304v100H24Z" strokeWidth="1.5" />
        <path d="M200 120c30-22 52-22 82 0M224 120c20-12 34-12 52 0M178 120c42-34 84-34 128 0" strokeWidth="1.2" />
      </svg>
      <div className="relative flex items-center gap-4 pl-3">
        <PawCrest size={64} />
        <div className="min-w-0">
          <p className="text-xs font-extrabold tracking-widest uppercase">Table Passport</p>
          <p className="font-display text-2xl leading-tight font-semibold" aria-label={`${count} of ${of} stamps`}>
            {count === 1 ? '1 stamp so far' : `${count} stamps so far`}
          </p>
        </div>
      </div>
    </div>
  );
}

function Slot({ entry, arrival, page }: { entry: CatalogEntry; arrival: number | null; page: () => Element | null }) {
  const hub = useHub();
  const nav = useNav();
  const still = useReducedMotion();
  const stamp = hub.stamps[entry.id];
  const art = stampArt(entry.id, entry.title);
  const tilt = tiltOf(entry.id);
  const delay = arrival === null ? 0 : 0.35 + arrival * GAP_S;

  useEffect(() => {
    if (arrival === null) return;
    const land = setTimeout(() => {
      sfx.play('place', { pitch: 0.7 });
      haptics.medium();
      if (!still) shake(page(), { intensity: 2, axis: 'y', duration: 140 });
    }, (delay + (still ? 0 : FALL_S)) * 1000);
    return () => clearTimeout(land);
  }, [arrival, delay, still, page]);

  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={() => nav.go(`/passport/${entry.id}`)}
        className="flex w-full flex-col items-center gap-1 rounded-control p-1 text-center"
        aria-label={stamp ? `${art.port} stamp for ${entry.title}, ${stampDate(stamp.stampedAt)}` : `No stamp yet for ${entry.title}`}
        data-stamp={stamp ? entry.id : undefined}
        data-slot={entry.id}
        data-arrival={arrival ?? undefined}
      >
        {stamp ? (
          <>
            <span className="relative block aspect-square w-full max-w-32">
              <motion.span
                key={arrival ?? 'still'}
                className="block size-full"
                initial={arrival === null ? false : still ? { opacity: 0, rotate: tilt } : { opacity: 0, scale: 1.5, rotate: tilt + 6 }}
                animate={{ opacity: 1, scale: 1, rotate: tilt }}
                transition={still ? { duration: 0.15, delay } : { duration: FALL_S, delay, ease: [0.6, 0, 0.9, 0.5], opacity: { duration: 0.1, delay } }}
              >
                <StampArt art={art} className="size-full" />
              </motion.span>
              {arrival !== null && !still &&
                FLECKS.map(([x, y]) => (
                  <motion.span
                    key={`${x}${y}`}
                    className="pointer-events-none absolute top-1/2 left-1/2 size-1.5 rounded-pill bg-ink-2"
                    initial={{ opacity: 0, x: x * 0.6, y: y * 0.6 }}
                    animate={{ opacity: [0, 0.7, 0], x, y }}
                    transition={{ delay: delay + FALL_S, duration: 0.5 }}
                  />
                ))}
            </span>
            <motion.span
              className="text-xs font-bold text-ink-2"
              initial={arrival === null || still ? false : { clipPath: 'inset(0 100% 0 0)' }}
              animate={{ clipPath: 'inset(0 0% 0 0)' }}
              transition={{ delay: delay + FALL_S + 0.15, duration: 0.5 }}
            >
              {stampDate(stamp.stampedAt)}
            </motion.span>
          </>
        ) : (
          <>
            <span className="block aspect-square w-full max-w-32"><StampSlot art={art} icon={hub.iconOf(entry.id)} className="size-full" /></span>
            <span className="text-xs leading-tight text-ink-2">{entry.title}</span>
          </>
        )}
      </button>
    </li>
  );
}

export function Passport() {
  const hub = useHub();
  const { reads, picksLoading, mine, me, stamps } = hub;
  const root = useRef<HTMLDivElement>(null);
  const page = useRef(() => root.current).current;
  /** What thunks down on this visit, a stamp earned meanwhile included; null until the stamps and what I have seen are both known. */
  const [arrivals, setArrivals] = useState<string[] | null>(null);

  const known = reads !== 'loading' && !picksLoading;
  useEffect(() => {
    if (!known || !hub.pair) return;
    const fresh = unseenStamps(stamps, mine.seenStamps);
    setArrivals((before) => {
      if (before && !fresh.some((s) => !before.includes(s.game))) return before;
      return [...new Set([...(before ?? []), ...fresh.map((s) => s.game)])].slice(0, THUNKS_PER_VISIT);
    });
    if (fresh.length > 0) {
      markStampsSeen(me.id, fresh.map((s) => s.game)).catch((err: unknown) => console.error('[table-nook] could not mark the stamps', err));
    }
  }, [known, hub.pair, stamps, mine.seenStamps, me.id]);

  if (!hub.pair) return <PartnerGate title={EMPTY.unpairedPassport.title} body={EMPTY.unpairedPassport.body} />;
  if (arrivals === null || hub.shelfLoading) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Opening the passport">
        <Skeleton variant="card" height="7rem" />
        <Skeleton variant="card" height="14rem" />
      </div>
    );
  }
  if (hub.entries.length === 0) return <EmptyState icon="🪵" title={EMPTY.noGames.title} body={EMPTY.noGames.body} />;

  const count = Object.keys(stamps).length;
  return (
    <div className="flex flex-col gap-6 [&>.oh-section]:mt-0" ref={root}>
      <Unread />
      <Cover count={count} of={hub.entries.length} />
      {count === 0 && reads === 'ready' && <p className="text-center font-display text-lg text-ink-2">{EMPTY.blankPassport}</p>}
      {PAGES.map(({ family, title }) => {
        const entries = hub.entries.filter((e) => e.family === family);
        return entries.length === 0 ? null : (
          <Section key={family} title={title}>
            <ul className={cx('grid grid-cols-3 gap-x-2 gap-y-4 rounded-card border border-line bg-surface p-3')}>
              {entries.map((e) => {
                const at = arrivals.indexOf(e.id);
                return <Slot key={e.id} entry={e} arrival={at === -1 ? null : at} page={page} />;
              })}
            </ul>
          </Section>
        );
      })}
    </div>
  );
}
