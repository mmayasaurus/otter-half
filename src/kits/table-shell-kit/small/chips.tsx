// StakeChip and SeriesChip: one line each in the chip row.
import { useState, type ReactElement } from 'react';
import { Handshake } from 'lucide-react';
import { useSession } from '@/core/sdk';
import { Badge, Button, Dialog } from '@/core/ui';
import { useSeries } from '@/kits/table-core-kit';
import { STAKE_ABOUT, clip } from '../copy';

export function StakeChip({ text }: { text?: string }): ReactElement | null {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)} aria-label={`Friendly stake: ${text}`}
        className="relative inline-flex h-[22px] shrink-0 items-center gap-1 rounded-pill bg-accent-soft px-2 text-xs font-semibold text-ink after:absolute after:-inset-2"
      >
        <Handshake size={13} aria-hidden="true" />
        {clip(text, 22)}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="On the table" actions={<Button block onClick={() => setOpen(false)}>Got it</Button>}>
        <p className="font-display text-lg break-words">{text}</p>
        <p className="mt-2 text-sm text-ink-2">{STAKE_ABOUT}</p>
      </Dialog>
    </>
  );
}

/** "Best of 5 · Sam 2 – 1 Robin"; nothing for a missing or unknown series. */
export function SeriesChip({ seriesId }: { seriesId?: string }): ReactElement | null {
  const series = useSeries(seriesId);
  const { me, partner } = useSession();
  if (!series) return null;
  const name = (id: string): string => (id === me?.id ? me.name : id === partner?.id ? partner.name : '?');
  const [a, b] = Object.keys(series.score).sort();
  return (
    <Badge variant="outline">
      {`Best of ${series.bestOf}${a && b ? ` · ${clip(name(a), 12)} ${series.score[a]} – ${series.score[b]} ${clip(name(b), 12)}` : ''}`}
    </Badge>
  );
}
