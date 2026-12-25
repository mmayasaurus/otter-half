// What my partner chose to show, and ways to turn toward it (spec 3.1 item 3). It reads; it never interprets.
import type { ReactElement } from 'react';
import { ChevronDown } from 'lucide-react';
import { now, type Member } from '@/core/sdk';
import { Button, Card, cx } from '@/core/ui';
import { SkyGlyph, type HelpTag, type Sky } from '@/kits/us-common-kit';
import { localMinutes } from './actions';
import { CARE, skyLine } from './catalog';
import { awayActive, awayLine } from './sky';

export function PartnerSky({ partner, sky, open, onToggle, onCare, onSqueeze }: {
  partner: Member;
  sky: Sky;
  open: boolean;
  onToggle: () => void;
  onCare: (help: HelpTag) => void;
  onSqueeze: () => void;
}): ReactElement {
  const away = awayActive(sky, now()) ? sky.away : undefined;
  const care = sky.help ? CARE[sky.help] : null;
  return (
    <Card padded={false}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left">
        <SkyGlyph kind={sky.kind} size={28} />
        <span className="min-w-0 flex-1 font-bold leading-snug text-ink">{skyLine(partner.name, sky.kind, sky.help)}</span>
        <ChevronDown aria-hidden="true" className={cx('size-5 shrink-0 text-ink-2 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      {open ? (
        <div className="flex flex-col gap-2 px-3 pb-3">
          {sky.note ? <p className="font-display text-lg text-ink [overflow-wrap:anywhere]">“{sky.note}”</p> : null}
          {away ? <p className="text-ink-2">⛵ {awayLine(away, away.backAt != null ? localMinutes(away.backAt) : null)}</p> : null}
          <div className="flex flex-wrap gap-2" role="group" aria-label={`Ways to turn toward ${partner.name}`}>
            {care && sky.help ? <Button size="sm" variant="secondary" icon={care.emoji} onClick={() => onCare(care.help)}>{care.label}</Button> : null}
            <Button size="sm" variant="secondary" icon="🐾" onClick={onSqueeze}>Squeeze</Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
