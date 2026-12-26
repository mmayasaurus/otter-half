// RowChip is the plain label of the chip row; StakeChip and SeriesChip stand on their own.
import { useState, type ReactElement } from 'react';
import { Handshake } from 'lucide-react';
import { useSession } from '@/core/sdk';
import { Badge, Button, Dialog, cx, renderIcon, type IconLike } from '@/core/ui';
import { useSeries } from '@/kits/table-core-kit';
import { STAKE_ABOUT, clip } from '../copy';

/**
 * A label in the 24 px chip row of a match: 18 px tall, clear of the header's scalloped edge. Too low to be a button, so
 * it is none; "Rules and stake" in the game menu tells the whole story.
 */
export function RowChip({ children, icon, tone = 'plain', fixed }: { children: string; icon?: IconLike; tone?: 'plain' | 'stake' | 'tide'; fixed?: boolean }): ReactElement {
  return (
    <span
      className={cx(
        'inline-flex h-[1.125rem] min-w-0 items-center gap-1 rounded-pill px-2 text-[0.6875rem] leading-none font-bold text-ink [&_svg]:size-3 [&_svg]:shrink-0',
        fixed && 'shrink-0', tone === 'stake' ? 'bg-accent-soft' : tone === 'tide' ? 'bg-primary-soft' : 'bg-surface-2',
      )}
      data-chip={tone}
    >
      {icon && renderIcon(icon)}
      <span className="truncate leading-tight">{children}</span>
    </span>
  );
}

export function StakeChip({ text }: { text?: string }): ReactElement | null {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)} aria-label={`Friendly stake: ${text}`}
        className="inline-flex min-h-11 shrink-0 items-center"
      >
        <span className="inline-flex h-[22px] items-center gap-1 rounded-pill bg-accent-soft px-2 text-xs font-semibold text-ink">
          <Handshake size={13} aria-hidden="true" />
          {clip(text, 22)}
        </span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="On the table" actions={<Button block onClick={() => setOpen(false)}>Got it</Button>}>
        <p className="font-display text-lg break-words">{text}</p>
        <p className="mt-2 text-sm text-ink-2">{STAKE_ABOUT}</p>
      </Dialog>
    </>
  );
}

/** "Best of 5 · Sam 2 – 1 Robin"; nothing for a missing or unknown series. `row`: for the chip row of a match. */
export function SeriesChip({ seriesId, row }: { seriesId?: string; row?: boolean }): ReactElement | null {
  const series = useSeries(seriesId);
  const { me, partner } = useSession();
  if (!series) return null;
  const name = (id: string): string => (id === me?.id ? me.name : id === partner?.id ? partner.name : '?');
  const [a, b] = Object.keys(series.score).sort();
  const line = `Best of ${series.bestOf}${a && b ? ` · ${clip(name(a), 12)} ${series.score[a]} – ${series.score[b]} ${clip(name(b), 12)}` : ''}`;
  return row ? <RowChip>{line}</RowChip> : <Badge variant="outline">{line}</Badge>;
}
