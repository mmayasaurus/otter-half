// A read that failed says so where its content would be, and nothing else goes blank.
import { Button, Card } from '@/core/ui';
import { COPY } from '../content/copy';
import { useHub } from '../data/useHub';

export function Unread() {
  const { reads, retry } = useHub();
  if (reads !== 'failed') return null;
  return (
    <Card variant="inset" padded="sm" role="status" className="flex items-center justify-between gap-3">
      <span className="text-ink-2">{COPY.readFailed}</span>
      <Button variant="ghost" size="sm" onClick={retry}>{COPY.tryAgain}</Button>
    </Card>
  );
}
