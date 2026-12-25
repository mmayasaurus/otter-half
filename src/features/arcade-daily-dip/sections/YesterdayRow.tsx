import { useNav } from '@/core/nav';
import { Card, ListRow } from '@/core/ui';
import type { Dip } from '../hooks/useDip';

/** Yesterday, when the day ended with only my shell in the pool. */
export function YesterdayRow({ dip }: { dip: Dip }) {
  const nav = useNav();
  if (dip.state !== 'solo-ready') return null;
  return (
    <Card padded={false} data-testid="dip-yesterday">
      <ListRow
        leading="🐚" title="Yesterday’s dip has washed in" subtitle="Open your shell" clamp={false}
        onClick={() => nav.go(`/reveal/${dip.raftDay}`)}
      />
    </Card>
  );
}
