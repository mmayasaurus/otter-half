// The sky badge and what it opens (spec 3.8, 4.8). It never says when a sky was put up.
import { useState, type ReactElement } from 'react';
import { Plus } from 'lucide-react';
import { haptics } from '@/core/fx';
import { go, link } from '@/core/nav';
import { now } from '@/core/sdk';
import { getFeature } from '@/core/registry';
import { Button, Dialog, cx } from '@/core/ui';
import { usePeople } from '../ctx';
import { HELP_TAGS, SKY_KINDS, helpLine, openWaterLine } from '../content/sky';
import { SkyGlyph } from '../art/skyGlyphs';
import { background } from '../platform';
import { useTogetherProfile } from '../profile';
import { clearSky, useSky } from '../sky';
import { clockText, deviceZone, isValidZone } from '../zones';
import { Overlay } from './Overlay';
import type { MemberId, Sky } from '../types';

export function SkyBadge({ member, size = 'sm', showEmpty = false }: { member: MemberId; size?: 'sm' | 'md'; showEmpty?: boolean }): ReactElement {
  const { me, partner } = usePeople();
  const sky = useSky(member);
  const [open, setOpen] = useState(false);
  const mine = member === me.id;
  const owner = mine ? me : partner?.id === member ? partner : null;
  const md = size === 'md';
  const editor = (): boolean => getFeature('us-ripples') != null;

  if (!sky) {
    if (!showEmpty || !mine) return <></>;
    return (
      <button type="button" className="group inline-grid min-h-11 min-w-11 place-items-center disabled:opacity-60" aria-label="Set your sky" disabled={!editor()} onClick={() => go(link('us-ripples', '/sky'))}>
        <span className={cx('grid place-items-center rounded-pill border-2 border-dashed border-line-strong text-ink-3 transition-transform duration-150 group-active:scale-90 motion-reduce:transition-none', md ? 'size-13' : 'size-8')}>
          <Plus className={md ? 'size-6' : 'size-4'} strokeWidth={2.8} aria-hidden="true" />
        </span>
      </button>
    );
  }

  const label = SKY_KINDS[sky.kind].label;
  return (
    <>
      <button
        type="button"
        className="group inline-flex min-h-11 min-w-11 max-w-full items-center justify-center gap-2.5 text-left"
        aria-label={`${mine ? 'Your' : `${owner?.name ?? 'Your partner'}'s`} sky: ${label}${sky.help ? `, ${helpLine(sky.help)}` : ''}`}
        aria-haspopup="dialog"
        onClick={() => {
          haptics.tap();
          if (mine && editor()) go(link('us-ripples', '/sky'));
          else setOpen(true);
        }}
      >
        <span
          aria-hidden="true"
          className={cx('grid shrink-0 place-items-center rounded-pill border-2 bg-surface transition-transform duration-150 group-active:scale-90 motion-reduce:transition-none', md ? 'size-13' : 'size-8')}
          style={{ borderColor: owner?.color ?? 'var(--oh-line-strong)' }}
        >
          <SkyGlyph kind={sky.kind} size={md ? 36 : 20} />
        </span>
        {md ? (
          <span className="flex min-w-0 flex-col items-start gap-0.5">
            <span className="font-display text-lg font-semibold leading-tight text-ink">{label}</span>
            {sky.help ? <HelpChip sky={sky} /> : null}
          </span>
        ) : null}
      </button>
      <Overlay><Dialog
        open={open}
        onClose={() => setOpen(false)}
        icon={<SkyGlyph kind={sky.kind} size={40} />}
        title={mine ? `Your sky is ${label.toLowerCase()}` : `${owner?.name ?? 'Your partner'}'s sky is ${label.toLowerCase()}`}
        body={SKY_KINDS[sky.kind].line}
        actions={(
          <>
            {mine ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setOpen(false);
                  background('clearing the sky', clearSky());
                }}
              >
                Clear
              </Button>
            ) : null}
            <Button onClick={() => setOpen(false)}>Close</Button>
          </>
        )}
      >
        <SkyWords sky={sky} />
      </Dialog></Overlay>
    </>
  );
}

const HelpChip = ({ sky }: { sky: Sky }) =>
  sky.help ? (
    <span className="inline-flex max-w-full items-center gap-1 rounded-pill bg-surface-2 px-2.5 py-0.5 text-[0.8125rem] font-bold text-ink-2">
      <span aria-hidden="true">{HELP_TAGS[sky.help].emoji}</span>
      <span className="min-w-0 truncate">{helpLine(sky.help)}</span>
    </span>
  ) : null;

function SkyWords({ sky }: { sky: Sky }): ReactElement | null {
  const { me } = usePeople();
  const [{ places }] = useTogetherProfile();
  const back = sky.away?.backAt;
  // My clock as Two Skies shows it, which is not the phone's while I am travelling.
  const myTz = places[me.id]?.tz;
  if (!sky.help && !sky.note && !sky.away) return null;
  return (
    <div className="flex flex-col items-start gap-2 text-left">
      <HelpChip sky={sky} />
      {sky.note ? <p className="text-ink [overflow-wrap:anywhere]">“{sky.note}”</p> : null}
      {sky.away ? <p className="text-sm text-ink-2">{openWaterLine(sky.away.label, back != null && back > now() ? clockText(back, isValidZone(myTz) ? myTz : deviceZone()) : undefined)}</p> : null}
    </div>
  );
}
