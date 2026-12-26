// This week's Good Tides in one card, on Home and on their own page (spec 3.1). It says what is open to me and what my
// partner chose to set out; it never says that anything is not there.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useToday } from '@/core/services';
import { Button, Card, ListRow, Row, Skeleton } from '@/core/ui';
import { nextOpening, roundState } from '../logic/rounds';
import { weekdayOf } from '../logic/weeks';
import { useOpenRound, useSeenRound } from '../store';
import type { Who } from '../store';
import { Basket } from './Basket';
import { opensAt, weekdayName } from './words';

function Told({ title, tone, children, basket }: { title: string; tone?: 'accent'; children?: ReactNode; basket?: boolean }): ReactNode {
  return (
    <Card tone={tone}>
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-lg font-bold leading-snug text-ink">{title}</p>
        {basket && <Basket size={76} />}
      </div>
      {children && <Row gap={2} className="mt-3 flex-wrap">{children}</Row>}
    </Card>
  );
}

/** What the module may say about a set of mine that is still sealed. */
export const tuckedLine = (at: number): string => {
  const until = opensAt(at);
  return until ? `Yours are tucked in the reeds until ${until}, or sooner.` : 'Yours open as soon as this phone is online.';
};

export function TideCard({ who, hub }: { who: Who; hub?: boolean }): ReactNode {
  const nav = useNav();
  const today = useToday();
  const { pick, sets, tide, loading } = useOpenRound(who);
  const [seenRound] = useSeenRound();
  const { me, partner } = who;
  if (loading) return <Skeleton className="h-24 rounded-card" />;
  const write = (label: string, variant?: 'secondary'): ReactNode => <Button variant={variant} onClick={() => nav.go('/tides/write')}>{label}</Button>;
  const theirsOf = (round: string) => sets.theirs.find((t) => t.round === round);

  const unseen = sets.mine.find((m) => m.round > seenRound && roundState(m, theirsOf(m.round)) === 'both-open');
  if (unseen) return <Told tone="accent" title="Both sets are open." basket><Button onClick={() => nav.go(`/tides/${unseen.round}`)}>Look</Button></Told>;

  if (pick) {
    const theirs = theirsOf(pick.round);
    if (theirs?.open && partner) {
      return <Told title={`${partner.name}’s three good tides are open.`}><Button onClick={() => nav.go(`/tides/${pick.round}`)}>Read</Button>{write('Add mine', 'secondary')}</Told>;
    }
    if (theirs && partner) return <Told title={`${partner.name} has set out three good tides. Yours open both.`} basket>{write('Write mine')}</Told>;
    if (tide.day === undefined && !sets.mine.length && !hub) {
      return <Told title={`Once a week: three good things, one of them about ${partner?.name ?? 'someone who was good to you'}.`}><Button onClick={() => nav.go('/tides')}>Start</Button></Told>;
    }
    return <Told title="Your three good tides are open.">{write('Write them')}</Told>;
  }
  const tucked = sets.mine.find((m) => m.mode === 'sealed' && !m.open);
  if (tucked) return <Card onClick={() => nav.go(`/tides/${tucked.round}`)} className="w-full text-left"><span className="flex items-center gap-3"><span className="min-w-0 flex-1 font-bold text-ink">{tuckedLine(tucked.at)}</span><Basket size={76} /></span></Card>;

  const next = tide.off ? 'Three Good Tides' : `Next one opens ${weekdayName(weekdayOf(nextOpening({ today, T: tide.T, mine: sets.mine.filter((m) => m.by === me.id).map((m) => m.round) })))}.`;
  return hub
    ? <Card variant="inset"><p className="text-ink-2">{tide.off ? 'No day for now. A set is always welcome when you pick one in Settings.' : next}</p></Card>
    : <Card padded={false}><ListRow leading="🌾" title={next} subtitle={tide.off ? 'Past weeks' : 'Three Good Tides'} chevron onClick={() => nav.go('/tides')} /></Card>;
}
