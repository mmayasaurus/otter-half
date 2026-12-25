// A6: one dated thing, read in full. For a small tide also what it brings, and where that gift is now.
import type { ReactElement } from 'react';
import { go } from '@/core/nav';
import { Button, Chip, Sheet } from '@/core/ui';
import { TIDE_BY_ID } from '../content/tides';
import { raftDayNumberOn } from '../calendar/raftday';
import { longDate } from '../calendar/dates';
import { useSnap } from '../hooks';
import { ports } from '../ports';
import { t } from '../strings';
import type { AlmanacEntry } from '../types';
import { entryDates } from '../words';
import { DayGarland, MoonGlyph, Scene } from './art';
import type { useGiftOpener } from './GiftOpener';
import { entryLink } from './pieces';
import { entryTone } from './tones';

type Opener = ReturnType<typeof useGiftOpener>;

function TideGiftState({ entry, opener }: { entry: AlmanacEntry; opener: Opener }): ReactElement | null {
  const { today, tideGifts, claims } = useSnap();
  const tide = TIDE_BY_ID.get(entry.id);
  if (!tide) return null;
  const open = tideGifts.find((g) => g.tide.id === tide.id);
  const claim = claims.get(tide.id);
  const { gift } = tide;
  const state = open
    ? null
    : claim
      ? t('entry.tide.has', { date: longDate(ports().localDay(undefined, claim.at), true) })
      : entry.end < today
        ? t('entry.tide.past', { gift: gift.name })
        : t(entry.start <= today ? 'entry.tide.now' : 'entry.tide.ahead', { gift: gift.name });
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-tone-soft p-4">
      <h3 className="text-sm font-semibold text-ink-2">{t('entry.tide.gift')}</h3>
      <div className="flex items-center gap-3">
        <span className="grid size-14 flex-none place-items-center rounded-full bg-surface text-3xl" aria-hidden>{gift.icon}</span>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold text-ink">{gift.name}</p>
          <p className="text-sm text-ink-2">{gift.blurb}</p>
        </div>
      </div>
      {state && <p className="text-ink">{state}</p>}
      {open && (
        <Button block variant="accent" loading={opener.busy === open.claimId} onClick={() => void opener.openTide(open)}>
          {t('entry.tide.washed')}
        </Button>
      )}
      {opener.offline && <p role="status" className="text-sm text-ink-2">{t('paths.offline')}</p>}
    </div>
  );
}

export function EntrySheet({ entry, opener, onClose }: { entry: AlmanacEntry | null; opener: Opener; onClose(): void }): ReactElement {
  const { today, settings, now, yourDays } = useSnap();
  const n = entry?.kind === 'raft-day' && settings.pairedDay ? raftDayNumberOn(entry.start, settings.pairedDay) : null;
  const yours = entry?.kind === 'your-day' ? yourDays.find((d) => `yours.${d.id}` === entry.id) : undefined;
  return (
    <Sheet
      open={entry !== null} onClose={onClose} tone={entry ? entryTone(entry) : undefined}
      title={entry && <span className="flex items-center gap-2"><span aria-hidden>{entry.icon}</span>{entry.title}</span>}
      description={entry ? entryDates(entry, today) : undefined}
    >
      {entry && (
        <div className="flex flex-col gap-4 pb-2">
          {entry.kind === 'tide' && <div className="overflow-hidden rounded-2xl"><Scene id={entry.id as `tide.${string}`} height={120} /></div>}
          {entry.kind === 'moon' && (
            <div className="flex justify-center"><MoonGlyph age={entry.id === 'moon.full' ? 0.5 : 0} size={96} south={now.hemisphere === 'south'} decorative /></div>
          )}
          {yours && <div className="flex justify-center"><DayGarland kind={yours.kind} label={yours.label} width={240} /></div>}
          {entry.line && <p className="text-lg text-ink">{entry.line}</p>}
          <TideGiftState entry={entry} opener={opener} />
          {entry.tags.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-ink-2">{t('entry.theme')}</h3>
              <div className="flex flex-wrap gap-2">
                {entry.tags.map((tag) => <Chip key={tag} size="sm">{tag.replace(/-/g, ' ')}</Chip>)}
              </div>
            </div>
          )}
          {n !== null && entry.start <= today && <Button block onClick={() => go(`/almanac/raft-days/${n}`)}>{t('entry.raft')}</Button>}
          {yours && <Button block variant="secondary" onClick={() => go(entryLink(entry, null))}>{t('entry.day')}</Button>}
        </div>
      )}
    </Sheet>
  );
}
