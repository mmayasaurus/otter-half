// Everything that is shared, both ways (spec 3.6). "From me" is the honest list of what my partner can open.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, SegmentedControl, Skeleton, Stack } from '@/core/ui';
import { takeBackShared, useSeen, useShared } from '../store';
import type { Who } from '../store';
import { NOTHING_BODY, NOTHING_TITLE } from '../ui/NothingHere';
import { CoupleCard } from '../ui/CoupleCard';
import { SharedRowCard } from './Home';

export default function Shared({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const { shared, loading } = useShared();
  const [, setSeen] = useSeen();
  const partner = who.partner;
  const mine = nav.query.get('tab') === 'mine';
  const theirs = shared.filter((s) => s.by === partner?.id);
  const own = shared.filter((s) => s.by === who.me.id);
  const newest = theirs[0]?.id;
  useEffect(() => {
    if (newest && !mine) setSeen({ shareId: newest });
  }, [newest, mine, setSeen]);

  if (!partner) return <Screen title="Shared"><EmptyState icon="🌊" title="Just you for now" body="Sharing switches on when your partner joins the Raft." /></Screen>;
  const list = mine ? own : theirs;
  return (
    <Screen title="Shared">
      <Stack gap={4}>
        <SegmentedControl<'theirs' | 'mine'> label="Whose" value={mine ? 'mine' : 'theirs'} onChange={(v) => nav.go(v === 'mine' ? '/shared?tab=mine' : '/shared', { replace: true })}
          options={[{ value: 'theirs', label: `From ${partner.name}` }, { value: 'mine', label: 'From me' }]} />
        <CoupleCard shared={shared} me={who.me.id} partner={partner.id} />
        {mine && own.length > 0 && <p className="text-ink-2">This is everything {partner.name} can see. Shared entries stay on their side for 60 days, then drift back to being just yours.</p>}
        {loading && !list.length ? <Skeleton className="h-20 rounded-card" />
          : !list.length ? <EmptyState icon="🌊" title={mine ? 'Nothing shared right now.' : NOTHING_TITLE} body={mine ? undefined : NOTHING_BODY} />
            : mine ? own.map((s) => (
              <div key={s.id}>
                <SharedRowCard shared={s} />
                <Button variant="ghost" size="sm" onClick={() => void takeBackShared(who, s)}>Take it back</Button>
              </div>
            )) : theirs.map((s) => <SharedRowCard key={s.id} shared={s} />)}
      </Stack>
    </Screen>
  );
}
