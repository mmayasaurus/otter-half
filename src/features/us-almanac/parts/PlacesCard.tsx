// Where the two of you are, what time it is there, and the "we're apart" switch (spec 3.11, 4.12).
import { AnimatePresence, motion } from 'motion/react';
import { useState, type ReactElement } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { deviceZone } from '@/core/services';
import { Avatar, Button, Card, Chip, ListRow, Section, Switch, toast } from '@/core/ui';
import { ProfileSheet, timeForBoth, TwoSkies, useKeyDates, useTogetherProfile, useUs, zoneClock } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { useMinute } from '../hooks';
import { countdownLabel, nextVisit } from '../keyDateView';
import { cityOf, differenceLine, minutesAhead } from '../places';
import { ROW } from './narrow';

const T = COPY.places;
const OFFSET = { [-1]: 'yesterday', 0: null, 1: 'tomorrow' } as const;

/** Both switches (here and in setup) say the same thing. */
export function useApart(): [boolean, (on: boolean) => void] {
  const { partner } = useUs();
  const [profile, patch] = useTogetherProfile();
  const bothSkies = partner !== null && profile.places[partner.id]?.tz !== undefined;
  return [
    profile.apartMode,
    (on) => {
      patch({ apartMode: on });
      if (on) sfx.play('whoosh', { volume: 0.4 });
      toast(on ? (bothSkies ? T.on : T.onOneSky) : T.off, { key: 'us-almanac.apart' });
    },
  ];
}

export function PlacesCard(): ReactElement {
  const { me, partner, profile, today } = useUs();
  const nav = useNav();
  const at = useMinute();
  const reduced = useReducedMotion();
  const [apart, setApart] = useApart();
  const [editing, setEditing] = useState(false);
  const dates = useKeyDates();

  const mine = profile.places[me.id];
  const theirs = partner ? profile.places[partner.id] : undefined;
  const myZone = mine?.tz ?? deviceZone();
  // Their phone writes it down the first time they open one of these pages. Until then nothing is claimed about their clock.
  const theirZone = theirs?.tz;
  const times = timeForBoth(at);
  const ahead = theirZone ? minutesAhead(zoneClock(at, myZone), zoneClock(at, theirZone)) : null;
  const visit = nextVisit(dates, today);
  // The kit's strip would show my own clock under their name.
  const skies = (apart && (!partner || theirZone !== undefined)) || (ahead !== null && ahead !== 0);
  const clock = (text: string, note: string | null): ReactElement => (
    <span className="flex flex-col items-end leading-tight @max-[15rem]:items-start">
      <span className="nums whitespace-nowrap font-display text-lg font-semibold text-ink">{text}</span>
      {note ? <span className="text-xs">{note}</span> : null}
    </span>
  );

  return (
    <Section title={T.title}>
      <Card padded={false}>
        <ListRow
          clamp={false}
          className={ROW}
          leading={<Avatar member={me} size={40} decorative />}
          title={mine?.label || <span className="text-tone">{T.nameYours}</span>}
          subtitle={cityOf(myZone)}
          trailing={clock(times.mine, null)}
          chevron
          onClick={() => setEditing(true)}
        />
        {partner ? (
          <ListRow
            clamp={false}
            className={ROW}
            leading={<Avatar member={partner} size={40} decorative />}
            title={theirs?.label || (theirZone ? cityOf(theirZone) : partner.name)}
            subtitle={theirZone === undefined ? (theirs?.label ? partner.name : T.unknown) : theirs?.label ? `${partner.name} · ${cityOf(theirZone)}` : partner.name}
            trailing={theirZone ? <span className="mr-7 @max-[15rem]:mr-0">{clock(times.theirs, OFFSET[times.theirDayOffset])}</span> : undefined}
          />
        ) : null}
        <div className="flex flex-col gap-3 border-t border-line p-4">
          {partner && ahead !== null ? <p className="text-sm font-bold text-ink-2">{differenceLine(partner.name, ahead)}{skies ? '' : `. ${T.sameSky}`}</p> : null}
          <Switch label={T.apart} description={T.apartHelper} value={apart} onChange={setApart} />
          <AnimatePresence initial={false}>
            {skies ? (
              <motion.div
                key="skies"
                className="-mx-1 overflow-hidden px-1"
                initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.24 }}
              >
                <TwoSkies />
              </motion.div>
            ) : null}
          </AnimatePresence>
          {apart && partner && !theirZone ? <p className="text-sm text-ink-2">{T.oneSky(partner.name)}</p> : null}
          {apart ? (
            <div className="flex justify-start">
              {visit ? (
                <Chip icon={visit.date.emoji ?? '🧳'} onClick={() => nav.go(`/date/${encodeURIComponent(visit.date.id)}`)}>
                  Next visit · {countdownLabel(visit.occ.inDays)}
                </Chip>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => nav.go('/dates/new?kind=visit')}>{T.addVisit}</Button>
              )}
            </div>
          ) : null}
        </div>
      </Card>
      <ProfileSheet open={editing} onClose={() => setEditing(false)} focus="places" />
    </Section>
  );
}
