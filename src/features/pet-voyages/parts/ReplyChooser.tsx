// The question card: pick one of three, finish a line if you like, seal it.
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useConnection } from '@/core/sdk';
import { Button, Card, TextField, cx } from '@/core/ui';
import { fillBlank } from '@/kits/pet-world-kit';
import type { Discovery, Reply } from '@/kits/pet-world-kit';
import { COPY, fill } from '../content/copy';
import type { Named } from '../data/store';
import { VOYAGE } from '../logic/config';

export function ReplyChooser({ found, blank, note, otter, duo, busy, onSend, onLater }: {
  found: Discovery; blank: { prompt: string; stem: string };
  /** what my otter already answered in my place */
  note?: string | undefined;
  otter: Named; duo: boolean; busy: boolean;
  onSend: (reply: Reply, line: string) => void; onLater: () => void;
}): ReactNode {
  const { online } = useConnection();
  const [picked, setPicked] = useState<Reply | null>(null);
  const [line, setLine] = useState('');
  const group = useId();
  const choose = (r: Reply): void => { setPicked(r); sfx.play('tap'); haptics.light(); };
  return (
    <div className="flex flex-col gap-5">
      <h2 id={group} className="font-display text-2xl leading-snug font-semibold text-balance text-ink">{found.question}</h2>
      {note && <p className="pvy-pencil rounded-card border-2 border-dashed border-line px-3.5 py-2.5 text-ink-2">{note}</p>}
      <div role="radiogroup" aria-labelledby={group} className="flex flex-col gap-2.5">
        {found.replies.map((r, i) => {
          const on = picked?.id === r.id;
          return (
            <button key={r.id} type="button" role="radio" aria-checked={on} tabIndex={on || (!picked && i === 0) ? 0 : -1} data-testid={`reply-${r.id}`}
              onClick={() => choose(r)}
              onKeyDown={(e) => {
                const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
                if (!step) return;
                e.preventDefault();
                const n = (i + step + found.replies.length) % found.replies.length;
                choose(found.replies[n] as Reply);
                (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
              }}
              className={cx(
                'flex min-h-14 items-center gap-3 rounded-card border-2 px-4 py-3 text-left text-ink transition-transform duration-150 ease-squish active:scale-[0.98] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tone',
                on ? 'border-tone bg-tone-soft' : 'border-line bg-surface',
              )}>
              <span aria-hidden="true" className={cx('grid size-6 shrink-0 place-items-center rounded-full border-2 text-sm leading-none', on ? 'border-tone bg-tone text-tone-ink' : 'border-line')}>{on ? '✓' : ''}</span>
              <span className="min-w-0">{r.text}</span>
            </button>
          );
        })}
      </div>
      <Card variant="flat" className="flex flex-col gap-3">
        <TextField label={blank.prompt} value={line} onChange={(v) => setLine(v.replace(/[\r\n]+/g, ' '))} maxLength={VOYAGE.lineMax} showCount
          hint={fill(COPY.lineHint, otter)} autoComplete="off" enterKeyHint="done" />
        <p className="pvy-hand text-lg leading-snug [overflow-wrap:anywhere] text-ink" data-testid="line-preview" aria-live="polite">{fillBlank(blank.stem, line)}</p>
      </Card>
      <div className="flex flex-col gap-2">
        <Button block size="lg" loading={busy} disabled={!picked || !online} onClick={() => picked && onSend(picked, line)}>{duo ? COPY.seal : COPY.sendReply}</Button>
        <p className="text-center text-sm text-ink-2">{online ? (duo ? COPY.sealNote : COPY.sendNote) : COPY.needsConnection}</p>
        <Button variant="ghost" block onClick={onLater}>{COPY.later}</Button>
      </div>
    </div>
  );
}
