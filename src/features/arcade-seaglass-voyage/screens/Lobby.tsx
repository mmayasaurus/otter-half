// The game's front door. Also the one place that turns arcade links on the root into the right screen.
import { useEffect, useState } from 'react';
import { CloudOff } from 'lucide-react';
import { useCollection, useConnection } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Badge, Card, ListRow, toast } from '@/core/ui';
import { ArcadeLobby, useArcadeLaunch, type ModeCard } from '@/kits/arcade-kit';
import { COMFORT_FOOTER, HOW_TO, copy, describeComfort } from '../content/copy';
import { COLL, sweepOldDips, type Voyage } from '../data/store';
import { GAME_ID, RULES_VERSION, TIDE_VARIANT } from '../logic/constants';
import type { AttemptDoc } from '../logic/types';
import { BoardsWaiting } from './BoardsWaiting';
import { ChartStrip } from './ChartStrip';
import { VoyageLog } from './VoyageLog';
import { placeName } from './level/Intro';

export function Lobby({ voyage }: { voyage: Voyage }) {
  const nav = useNav();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  const { online } = useConnection();
  const { chart, partner } = voyage;
  const [log, setLog] = useState(false);
  const target = launch.kind === 'daily' ? `/tide?daily=${launch.daily.raftDay}`
    : launch.kind === 'challenge' ? (launch.challenge ? `/tide?challenge=${launch.challenge.id}` : null)
      : launch.kind === 'mode' ? (launch.modeId === TIDE_VARIANT ? '/tide' : launch.modeId === 'voyage' ? '/map' : null) : null;
  const elsewhere = launch.kind === 'daily' && launch.state === 'other-game';
  const lost = launch.kind === 'challenge' && launch.state === 'not-found';
  useEffect(() => {
    if (elsewhere || lost) {
      toast(elsewhere ? 'Today’s dip is a different game.' : 'That challenge has drifted out of sight.', { key: 'sgv-launch' });
      nav.go('/', { replace: true });
    } else if (target) nav.go(target, { replace: true });
  }, [target, elsewhere, lost, nav]);

  const attempts = useCollection<AttemptDoc>(COLL.attempts);
  useEffect(() => sweepOldDips(attempts.docs), [attempts.docs]);

  const modes: ModeCard[] = [
    {
      id: 'voyage', title: 'The Voyage', model: 'async-coop', needsPartner: false, onSelect: () => nav.go('/map'),
      blurb: `Level ${chart.next} · ${placeName(chart.next)}${partner ? ` · ${chart.pairedCount} paired` : ''}`,
    },
    {
      id: TIDE_VARIANT, title: 'Tide 15', blurb: 'Most points in 15 moves', model: 'async-duel', variantId: TIDE_VARIANT, needsPartner: false,
      onSelect: () => nav.go('/tide'),
    },
  ];
  return (
    <ArcadeLobby
      gameId={GAME_ID} modes={modes} howTo={HOW_TO} describeComfort={(level) => [...describeComfort(level), COMFORT_FOOTER]}
      hero={(
        <div className="flex flex-col gap-3">
          {!online && voyage.loading === false && <OfflineChip />}
          <ChartStrip voyage={voyage} />
          <BoardsWaiting voyage={voyage} forMe />
        </div>
      )}
      extras={(
        <div className="flex flex-col gap-5">
          <BoardsWaiting voyage={voyage} forMe={false} />
          <Card padded={false}><ListRow leading="🧭" title="The voyage so far" subtitle="Stars, islands and settings" onClick={() => setLog(true)} chevron /></Card>
          <VoyageLog open={log} onClose={() => setLog(false)} voyage={voyage} />
        </div>
      )}
    />
  );
}

function OfflineChip() {
  return <Badge tone="neutral" icon={<CloudOff size={14} />} className="self-start">{copy.offlineChip}</Badge>;
}
