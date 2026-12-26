// The three tiles this kit may put on home. Each returns null when it has nothing to show. `bare` leaves the
// "Tuck away" button to a home that draws its own.
import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { prefersReducedMotion } from '@/core/fx';
import { go } from '@/core/nav';
import { Card, IconButton } from '@/core/ui';
import { FIRST_SEASON_ID, REACTIONS } from '../config';
import { useStore } from '../hooks';
import { openKey } from '../store';
import { text } from '../strings';
import { BottleShape } from './Scenes';
import { RaftDayCard } from './RaftDayCard';

interface TileProps {
  bare?: boolean;
}

/** Room for the "Tuck away" button in the corner; a home that draws its own gets the arrow instead. */
const inner = (bare?: boolean): string => `flex items-center gap-3 p-4 ${bare ? '' : 'pr-13'}`;
const Arrow = () => <ChevronRight className="shrink-0 text-tone" size={22} strokeWidth={2.6} aria-hidden="true" />;

function Tuckable({ id, bare, children }: { id: string; bare?: boolean; children: ReactNode }) {
  const { store } = useStore();
  if (bare) return children;
  return (
    <div className="relative">
      {children}
      <IconButton label={text('btn.tuckAway')} icon={X} className="absolute top-1 right-1" onClick={() => void store.tuckAway(id)} />
    </div>
  );
}

export function ReportTile({ bare }: TileProps) {
  const { store } = useStore();
  const bottle = useRef<SVGSVGElement>(null);
  const week = store.homeReport()?.week;
  useEffect(() => {
    if (!week || prefersReducedMotion()) return;
    bottle.current?.animate([{ translate: '0 -10px', rotate: '-6deg' }, { translate: '0 5px', rotate: '4deg' }, { translate: '0 0', rotate: '0deg' }], {
      duration: 600, easing: 'ease-out',
    });
  }, [week]);
  if (!week) return null;
  const { reactions } = store.reportView(week);
  const theirs = Object.entries(reactions).find(([id]) => id !== store.who()?.me)?.[1];
  const glyph = REACTIONS.find((r) => r.id === theirs)?.glyph;
  return (
    <Tuckable id={openKey.report(week)} bare={bare}>
      <Card padded={false} tone="cove" onClick={() => go(`/report/${week}`)} className="text-left">
        <span className={inner(bare)}>
          <span className="relative shrink-0">
            <svg ref={bottle} width="72" height="52" viewBox="-74 -46 148 92" aria-hidden="true">
              <g transform="rotate(-16)"><BottleShape /></g>
            </svg>
            {glyph && <span className="absolute -top-1 -right-1 text-xl" aria-hidden="true">{glyph}</span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg leading-tight font-semibold text-balance text-ink">{text('home.report.title')}</span>
            <span className="block text-ink-2">{text('home.report.line')}</span>
          </span>
          {bare && <Arrow />}
        </span>
      </Card>
    </Tuckable>
  );
}

export function RaftDayTile({ bare }: TileProps) {
  const month = useStore().store.homeRaftDay()?.month;
  if (!month) return null;
  return (
    <Tuckable id={openKey.raftDay(month)} bare={bare}>
      <RaftDayCard month={month} variant="home" corner={!bare} />
    </Tuckable>
  );
}

export function FirstSeasonTile({ bare }: TileProps) {
  const doc = useStore().store.homeFirstSeason();
  if (!doc) return null;
  return (
    <Tuckable id={openKey.firstSeason} bare={bare}>
      <Card padded={false} tone="pearl" onClick={() => go(`/report/${FIRST_SEASON_ID}`)} className="text-left">
        <span className={inner(bare)}>
          <span className="grid size-13 shrink-0 place-items-center rounded-card bg-surface text-3xl" aria-hidden="true">🎐</span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg leading-tight font-semibold text-ink">{doc.card.title}</span>
            <span className="block text-ink-2">{text('season.home.line')}</span>
          </span>
          {bare && <Arrow />}
        </span>
      </Card>
    </Tuckable>
  );
}
