// The front door. Links that name a mode, a dip, a challenge or the wall are sent on from here.
import { useEffect } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import { useMutualOptIn } from '@/core/services';
import { useNav } from '@/core/nav';
import { Card, ListRow } from '@/core/ui';
import { ArcadeLobby, LaunchNotice, useArcadeLaunch, useBests, useCoopRecord, type ArcadeLaunch, type ModeCard } from '@/kits/arcade-kit';
import { COMFORT_TEXT, FINDS, copy } from '../content';
import { COVER_KEY, GAME_ID, tidyRuns, useEndlessBest, useSavedRun, useSeen, useSill, useWall, useWallLog, type Seen } from '../data/store';
import { RULES_VERSION } from '../logic/constants';
import { savedState } from '../logic/run';
import { canCover, seatOf } from '../logic/turns';
import type { WallDoc } from '../logic/types';
import { HOW_TO_STEPS, HeroStrip } from '../view/art';
import { useClock } from '../view/bits';

const MODE_ROUTES: Record<string, string> = { wall: '/wall', launch15: '/play/launch15', endless: '/play/endless' };

function routeOf(launch: ArcadeLaunch): string | null {
  switch (launch.kind) {
    case 'daily': return `/play/launch15?daily=${launch.daily.raftDay}`;
    case 'challenge': return launch.challenge ? `/play/${launch.challenge.variantId === 'endless' ? 'endless' : 'launch15'}?challenge=${launch.challenge.id}` : null;
    case 'match': return '/wall';
    case 'mode': return MODE_ROUTES[launch.modeId] ?? null;
    default: return null;
  }
}

function wallBadge(wall: WallDoc | undefined, meId: string, partnerName: string, seen: Seen, at: number, cover: boolean): string {
  if (!wall) return copy.badge.start;
  if (wall.core.status === 'ashore') {
    const read = seen.wallNo > wall.wallNo || (seen.wallNo === wall.wallNo && seen.ended === true);
    return read ? copy.badge.start : copy.badge.ashore(wall.core.rows);
  }
  const seat = seatOf(wall, meId);
  if (seat === null || wall.turn === seat) return copy.badge.mine;
  return canCover(wall, seat, at, cover) ? copy.badge.cover : copy.badge.theirs(partnerName);
}

export function Lobby() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  const { wall } = useWall();
  const { seen } = useSeen();
  const cover = useMutualOptIn(COVER_KEY).active;
  const at = useClock();
  const fifteen = useSavedRun('launch15').run;
  const endless = useSavedRun('endless').run;
  const kitBest = useBests(GAME_ID, 'endless').mine?.score;
  const [ownBest] = useEndlessBest();
  const { raw } = useSill();
  const { walls } = useWallLog();
  const record = useCoopRecord(GAME_ID, 'wall-rows');

  const target = routeOf(launch);
  useEffect(() => {
    if (target) nav.go(target, { replace: true });
  }, [target, nav]);
  useEffect(() => tidyRuns(me.id), [me.id]);

  // A challenge that is still on its way, or that nobody can find, belongs to no wall: the kit has the words for it.
  if (launch.kind === 'challenge' && !target) {
    return <LaunchNotice launch={launch} onBack={launch.clear} onFreeRun={() => nav.go('/play/launch15', { replace: true })} />;
  }

  const best = Math.max(kitBest ?? 0, ownBest);
  const running = wall?.core.status === 'playing';
  const deepest = Math.max(record ?? 0, wall?.core.rows ?? 0, ...walls.map((w) => w.rows));
  const modes: ModeCard[] = [
    {
      id: 'wall', ...copy.modes.wall, model: 'async-turns', onSelect: () => nav.go('/wall'),
      badge: partner ? wallBadge(wall, me.id, partner.name, seen, at, cover) : undefined,
    },
    {
      id: 'launch15', ...copy.modes.launch15, model: 'async-duel', variantId: 'launch15', needsPartner: false, onSelect: () => nav.go('/play/launch15'),
      badge: savedState(fifteen) === 'resume' && fifteen!.core.launches > 0 ? copy.badge.resume15(fifteen!.core.launches) : undefined,
    },
    {
      id: 'endless', ...copy.modes.endless, model: 'solo', variantId: 'endless', onSelect: () => nav.go('/play/endless'),
      badge: savedState(endless) === 'resume' && endless!.core.launches > 0 ? copy.badge.resumeEndless(endless!.core.rows) : best > 0 ? copy.badge.best(best) : undefined,
    },
  ];
  return (
    <ArcadeLobby
      gameId={GAME_ID} modes={modes} howTo={HOW_TO_STEPS} describeComfort={(level) => COMFORT_TEXT[level]}
      hero={<HeroStrip core={running ? wall.core : undefined} me={me} partner={partner} />}
      extras={wall ? (
        <Card variant="outline" padded={false} data-testid="cc-sill-row">
          <ListRow
            leading={<span aria-hidden="true" className="text-2xl">🪟</span>} title={copy.sill.title} subtitle={copy.sillRow(Math.min(raw, FINDS.length), deepest)}
            onClick={() => nav.go('/sill')} chevron
          />
        </Card>
      ) : undefined}
    />
  );
}
