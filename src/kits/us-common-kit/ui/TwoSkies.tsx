// Both skies at once, for when you are apart or on different clocks (spec 3.11, 4.11).
import { useState, type ReactElement } from 'react';
import { OtterAvatar, cx } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { COPY } from '../content/copy';
import { usePeople } from '../ctx';
import { useTogetherProfile } from '../profile';
import { orbAt, showsTwoSkies } from '../skiesRules';
import { useMinute } from '../time';
import { bothTimes, clockText, deviceZone, isValidZone, skyPhase, zoneClock, zoneOffsetMinutes } from '../zones';
import { Overlay } from './Overlay';
import { ProfileSheet } from './ProfileSheet';
import { SkyBadge } from './Sky';
import { ZoneDriftChip } from './ZoneDrift';
import './kit.css';
import type { SkyPhase } from '../types';

const PHASES: SkyPhase[] = ['dawn', 'day', 'dusk', 'night'];
const STARS = [[16, 14, 0], [38, 9, 0.9], [55, 20, 1.7], [27, 30, 2.3], [68, 11, 0.4]] as const;

export function TwoSkies({ compact = false }: { compact?: boolean }): ReactElement | null {
  const { me, partner } = usePeople();
  const [profile] = useTogetherProfile();
  const at = useMinute();
  const [open, setOpen] = useState(false);
  const zone = (m: Member): string | null => {
    const tz = profile.places[m.id]?.tz;
    return isValidZone(tz) ? tz : null;
  };
  const myTz = zone(me) ?? deviceZone();
  const theirTz = partner ? zone(partner) : null; // null: their phone has not said yet, and mine would be a guess
  if (!showsTwoSkies(profile.apartMode, zoneOffsetMinutes(at, myTz), theirTz ? zoneOffsetMinutes(at, theirTz) : null)) return null;

  const times = bothTimes(at, myTz, theirTz);
  const shift = times.theirDayOffset === 1 ? 'tomorrow' : times.theirDayOffset === -1 ? 'yesterday' : null;
  const summary = `${times.mine} here${partner && theirTz ? `, ${times.theirs}${shift ? ` ${shift}` : ''} for ${partner.name}` : ''}. Open places`;
  const sheet = <Overlay><ProfileSheet open={open} onClose={() => setOpen(false)} focus="places" /></Overlay>;

  if (compact) {
    return (
      <>
        <button type="button" className="flex min-h-11 max-w-full flex-wrap items-center gap-x-2 text-left text-sm font-bold text-ink-2" aria-label={summary} onClick={() => setOpen(true)}>
          <span className="inline-flex items-center gap-1.5"><PhaseDot at={at} tz={myTz} /><span className="nums">{times.mine} here</span></span>
          {partner && theirTz ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex min-w-0 items-center gap-1.5"><PhaseDot at={at} tz={theirTz} /><span className="nums truncate">{times.theirs} for {partner.name}</span></span>
            </>
          ) : null}
        </button>
        {sheet}
      </>
    );
  }
  return (
    <section aria-label="Two skies" className="flex flex-col gap-2.5">
      <div className="uck-skies__grid relative">
        <button type="button" className="absolute inset-0 z-10 rounded-card" aria-label={summary} onClick={() => setOpen(true)} />
        <Panel member={me} place={profile.places[me.id]?.label} tz={myTz} at={at} mine />
        {partner ? (
          theirTz
            ? <Panel member={partner} place={profile.places[partner.id]?.label} tz={theirTz} at={at} note={shift} />
            : <OpenPanel member={partner} />
        ) : null}
      </div>
      <ZoneDriftChip />
      {sheet}
    </section>
  );
}

const PhaseDot = ({ at, tz }: { at: number; tz: string }) => (
  <span aria-hidden="true" className="uck-phase" data-phase={skyPhase(zoneClock(at, tz).hour)} style={{ width: 14, height: 14 }} />
);

/** Room kept for a partner whose zone is not known: no clock and no sun, because either would be a claim. */
function OpenPanel({ member }: { member: Member }): ReactElement {
  return (
    <div className="uck-sky uck-sky--open" data-phase="unknown">
      <svg aria-hidden="true" className="uck-sky__sea w-full" viewBox="0 0 160 28" preserveAspectRatio="none">
        <path d="M0 9q10-7 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0V28H0z" />
      </svg>
      <span className="absolute right-0.5 top-0.5 z-20"><SkyBadge member={member.id} size="sm" /></span>
      <div className="flex min-h-[inherit] flex-col justify-end gap-1 px-3 pb-1 pt-9">
        <p className="font-display text-lg font-semibold leading-tight">{member.name}'s sky goes here</p>
        <div className="flex items-start justify-between gap-1">
          <p className="min-w-0 text-xs font-bold text-ink-2">{COPY.skyToCome}</p>
          <span className="shrink-0"><OtterAvatar look={member.otter} size={44} mood="happy" /></span>
        </div>
      </div>
    </div>
  );
}

function Panel({ member, place, tz, at, mine = false, note }: { member: Member; place?: string; tz: string; at: number; mine?: boolean; note?: string | null }): ReactElement {
  const clock = zoneClock(at, tz);
  const phase = skyPhase(clock.hour);
  const orb = orbAt(clock.hour, clock.minute);
  return (
    <div className="uck-sky shadow-card" data-phase={phase}>
      {/* All four washes are there, so a new phase cross-fades instead of jumping. */}
      {PHASES.map((p) => <span key={p} aria-hidden="true" className="uck-sky__wash" data-phase={p} data-on={p === phase} />)}
      {phase === 'night' ? STARS.map(([x, y, delay]) => (
        <span key={x} aria-hidden="true" className="uck-star" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }} />
      )) : null}
      <span aria-hidden="true" className="uck-sky__orb" style={{ left: `${orb.x}%`, top: `${orb.y * 0.6}%` }}>
        <svg className="uck-art" data-fine="true" viewBox="0 0 24 24" width={34} height={34}>
          {orb.body === 'sun' ? <circle className="gold" cx="12" cy="12" r="8" /> : <path className="gold" d="M14.5 3.2a9 9 0 1 0 6.3 12.8a7.4 7.4 0 0 1-6.3-12.800z" />}
        </svg>
      </span>
      <svg aria-hidden="true" className="uck-sky__sea w-full" viewBox="0 0 160 28" preserveAspectRatio="none">
        <path d="M0 9q10-7 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0V28H0z" />
      </svg>
      <span className="absolute right-0.5 top-0.5 z-20"><SkyBadge member={member.id} size="sm" /></span>
      {/* The time has a line to itself: "12:18 AM" and an otter do not fit side by side on a small phone. */}
      <div className="flex min-h-[inherit] flex-col justify-end px-3 pb-1">
        <p className="truncate text-[0.8125rem] font-bold leading-tight text-ink-2">{place || (mine ? 'You' : member.name)}</p>
        <p className="nums whitespace-nowrap font-display text-[1.625rem] font-semibold leading-none" data-clock>{clockText(at, tz)}</p>
        <div className="flex items-start justify-between gap-1">
          <p className={cx('text-xs font-bold text-ink-2', !note && 'invisible')}>{note ?? 'today'}</p>
          <span className="shrink-0" data-otter><OtterAvatar look={member.otter} size={52} mood={phase === 'night' ? 'sleepy' : 'happy'} /></span>
        </div>
      </div>
    </div>
  );
}
