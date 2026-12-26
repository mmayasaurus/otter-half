import { useNav } from '@/core/nav';
import { useSession } from '@/core/sdk';
import { Card, ListRow, Section, Skeleton, formatRelative } from '@/core/ui';
import { ArcadeLobby, type ComfortLevel, type ModeCard } from '@/kits/arcade-kit';
import { COMFORT_LINE, GAME, MODES, PEBBLE_LINE, copy } from '../content/copy';
import { useMatches, type MatchRow } from '../data/useMatches';
import type { ModeId } from '../logic/types';
import { Hero } from '../ui/Demo';
import { useHowTo } from '../ui/HowTo';
import { PearlLooks, useBestRallies, useLook } from '../ui/PearlLooks';
import { useSeats } from '../ui/seats';

const RECENT = 5;
const describe = (level: ComfortLevel): string[] => [COMFORT_LINE[level], PEBBLE_LINE[level]];

function Rallies() {
  const { sofa, phones } = useBestRallies();
  return (
    <Section title={copy.lobby.rallies}>
      <Card padded="sm" data-testid="pv-rallies">
        {sofa || phones ? (
          <dl className="grid grid-cols-2 gap-3 text-center">
            {([[copy.lobby.sofa, sofa], [copy.lobby.phones, phones]] as const).map(([label, n]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-sm font-bold text-ink-2">{label}</dt>
                <dd className="font-display text-3xl leading-tight nums">{n ?? <span className="text-base text-ink-2">{copy.lobby.none}</span>}</dd>
              </div>
            ))}
          </dl>
        ) : <p className="py-1 text-center text-ink-2">{copy.lobby.none}</p>}
      </Card>
    </Section>
  );
}

function RecentRow({ row }: { row: MatchRow }) {
  const { me, partner } = useSession();
  const mine = row.score[me?.id ?? ''] ?? 0;
  const theirs = row.score[partner?.id ?? ''] ?? 0;
  const score = `${mine}–${theirs}`;
  const done = row.status === 'finished';
  const winner = row.winner === me?.id ? me : row.winner === partner?.id ? partner : null;
  return (
    <ListRow
      leading={done ? '🏓' : '🌊'} title={done ? copy.lobby.recentTitle(score, copy.lobby.where[row.mode]) : copy.lobby.left(score)}
      subtitle={[done && winner ? copy.result.winner(winner.name) : null, formatRelative(row.at)].filter(Boolean).join(' · ')}
    />
  );
}

function Recent() {
  const { rows, loading } = useMatches(RECENT);
  const { partner } = useSession();
  if (!partner || (!loading && rows.length === 0)) return null;
  return (
    <Section title={copy.lobby.recent}>
      {loading ? <Skeleton variant="card" height={72} /> : <Card padded={false} data-testid="pv-recent">{rows.map((row) => <RecentRow key={row.id} row={row} />)}</Card>}
    </Section>
  );
}

export function Lobby() {
  const nav = useNav();
  const howTo = useHowTo();
  const look = useLook();
  const { looks, partner } = useSeats(0);
  const { looks: withBot } = useSeats(0, true);
  const [left, right] = partner ? looks : withBot;
  const card = (id: ModeId, model: ModeCard['model'], more: Partial<ModeCard> = {}): ModeCard => ({ id, ...MODES[id], model, onSelect: () => nav.go(`/${id}`), ...more });
  const modes: ModeCard[] = [
    card('sofa', 'same-phone', { badge: copy.bestBadge, needsPartner: false }),
    card('pebble', 'solo'),
    card('rally', 'same-phone', { needsPartner: false }),
    card('live', 'live-versus', { needsPartner: true }),
    card('rally-live', 'live-coop', { needsPartner: true }),
  ];
  return (
    <ArcadeLobby
      gameId={GAME} modes={modes} howTo={howTo} describeComfort={describe} hero={<Hero left={left} right={right} look={look} />}
      extras={(
        <>
          <Rallies />
          <PearlLooks />
          <Recent />
        </>
      )}
    />
  );
}
