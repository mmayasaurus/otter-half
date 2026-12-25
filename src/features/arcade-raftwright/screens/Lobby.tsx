// The front door. Links that name a mode, a dip, a challenge or the shared board are sent on from here.
import { useEffect } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Card, Skeleton, toast } from '@/core/ui';
import { ArcadeLobby, useArcadeLaunch, type ArcadeLaunch, type ModeCard } from '@/kits/arcade-kit';
import { COMFORT_TEXT, copy, emoji } from '../content';
import { GAME_ID, checkMilestones, isResumable, useFleet, useMarks, useSavedRun, useSharedDeck } from '../data/store';
import { unpackBoard } from '../logic/deck';
import { fleetView } from '../logic/fleet';
import { liveMarks, type MarkOwner } from '../logic/marks';
import { RULES_VERSION } from '../logic/rules';
import { seatOf } from '../logic/shared';
import { otherSeat, type SharedDeckDoc } from '../logic/types';
import { HOW_TO_STEPS, HeroStrip, RaftArt } from '../view/art';
import { useSharedStats } from './SharedScreen';

const MODE_ROUTES: Record<string, string> = { endless: '/play/endless', deck20: '/play/deck20', shared: '/shared', fleet: '/fleet' };

function routeOf(launch: ArcadeLaunch): string | null {
  switch (launch.kind) {
    case 'daily': return `/play/deck20?daily=${launch.daily.raftDay}`;
    case 'challenge': {
      if (launch.state === 'loading') return null;
      const { challenge } = launch;
      // One that cannot be found still goes to a screen that says so.
      return challenge ? `/play/${challenge.variantId === 'endless' ? 'endless' : 'deck20'}?challenge=${challenge.id}` : null;
    }
    case 'match': return '/shared';
    case 'mode': return MODE_ROUTES[launch.modeId] ?? null;
    default: return null;
  }
}

/** "Your turn · 🐾 2": whose go it is, plus any notes the partner left on the deck. */
function sharedBadge(deck: SharedDeckDoc | undefined, owners: readonly MarkOwner[], meId: string | undefined, partnerName: string): string {
  if (!deck || deck.core.status === 'finished') return copy.badge.start;
  const seat = seatOf(deck, meId);
  if (deck.core.status === 'stuck' || seat === null) return copy.badge.full;
  const notes = liveMarks(owners[otherSeat(seat)]!, deck, unpackBoard(deck.core.board)).sort((a, b) => b.at - a.at);
  const turn = deck.turn === seat ? copy.badge.mine : copy.badge.theirs(partnerName);
  return notes.length > 0 ? `${turn} · ${emoji(notes[0]!.e)} ${notes.length}` : turn;
}

function FleetStrip({ onOpen }: { onOpen: () => void }) {
  const { total, loading } = useFleet();
  const { sections, rafts, onNext } = fleetView(total.sections);
  if (loading && total.sections === undefined) return <Skeleton variant="card" height={76} />;
  const newest = Array.from({ length: Math.min(rafts, 4) }, (_, i) => rafts - 1 - i).reverse();
  return (
    <Card onClick={onOpen} data-testid="rw-fleet-strip">
      <div className="mb-1 flex items-end gap-1.5" aria-hidden="true">
        {newest.map((k) => <RaftArt key={k} k={k} className="h-12 min-w-0 flex-1" />)}
        <RaftArt k={rafts} sections={onNext} className="h-12 min-w-0 flex-1" />
      </div>
      <p className="text-sm font-bold">{sections === 0 ? copy.fleet.none : copy.fleet.strip(rafts, onNext)}</p>
    </Card>
  );
}

export function Lobby() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  const { deck } = useSharedDeck();
  const owners = useMarks(deck);
  const endless = useSavedRun('endless').run;
  const deck20 = useSavedRun('deck20').run;
  useSharedStats(deck);

  const target = routeOf(launch);
  const lost = launch.kind === 'challenge' && launch.state === 'not-found';
  useEffect(() => {
    if (target) nav.go(target, { replace: true });
    else if (lost) {
      toast(copy.play.lostChallenge, { key: 'rw-launch' });
      nav.go('/', { replace: true });
    }
  }, [target, lost, nav]);
  useEffect(() => checkMilestones((n) => toast(copy.fleet.milestoneToast(n), { icon: '🛶', tone: 'good', key: 'rw-fleet' })), []);

  const modes: ModeCard[] = [
    {
      id: 'shared', ...copy.modes.shared, model: 'async-turns', onSelect: () => nav.go('/shared'),
      badge: partner ? sharedBadge(deck, owners, me?.id, partner.name) : undefined,
    },
    {
      id: 'deck20', ...copy.modes.deck20, model: 'async-duel', variantId: 'deck20', needsPartner: false, onSelect: () => nav.go('/play/deck20'),
      badge: isResumable(deck20) && deck20.core.placed > 0 ? copy.badge.resume20(deck20.core.placed) : undefined,
    },
    {
      id: 'endless', ...copy.modes.endless, model: 'solo', variantId: 'endless', onSelect: () => nav.go('/play/endless'),
      badge: isResumable(endless) && endless.core.placed > 0 ? copy.badge.resume : undefined,
    },
  ];
  return (
    <ArcadeLobby
      gameId={GAME_ID} modes={modes} howTo={HOW_TO_STEPS} describeComfort={(level) => COMFORT_TEXT[level]}
      hero={<HeroStrip me={me} partner={partner} />} extras={<FleetStrip onOpen={() => nav.go('/fleet')} />}
    />
  );
}
