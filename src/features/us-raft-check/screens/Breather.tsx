// A pause always comes with a time, the same one on both phones, and never says who asked (spec 3.4). Calm zone.
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { now as serverNow } from '@/core/sdk';
import { day } from '@/core/services';
import { useNav } from '@/core/nav';
import { Button, Chip, Screen, Sheet, toast } from '@/core/ui';
import { canHandoff, handoff } from '@/kits/us-common-kit';
import { BREATHER_LINE } from '../content';
import { useRoomSession } from '../data';
import { sameTimeTomorrow } from '../logic/room';
import { useRaft } from '../raft';
import type { Check, RoomState } from '../types';
import { Calm } from '../ui/Calm';
import { BiggerThanAnApp, RangeLine } from '../ui/bits';
import { breatherLine } from '../ui/clock';

const MINUTE = 60_000;
const LENGTHS: { label: string; at(now: number): number }[] = [
  { label: '20 min', at: (n) => n + 20 * MINUTE },
  { label: '30 min', at: (n) => n + 30 * MINUTE },
  { label: '1 hour', at: (n) => n + 60 * MINUTE },
  { label: 'Tomorrow, same time', at: (n) => sameTimeTomorrow(n, day.zone()) },
];

export function BreatherSheet({ open, onClose, onPick }: { open: boolean; onClose(): void; onPick(backAt: number): void }): ReactElement {
  const [pick, setPick] = useState(0);
  return (
    <Sheet open={open} onClose={onClose} title="How long?" tone="neutral"
      footer={<Button block onClick={() => { onPick(LENGTHS[pick].at(serverNow())); onClose(); }}>Take a breather</Button>}>
      <div role="group" aria-label="How long?" className="flex flex-wrap gap-2 pb-4">
        {LENGTHS.map((l, i) => <Chip key={l.label} selected={pick === i} onClick={() => setPick(i)}>{l.label}</Chip>)}
      </div>
    </Sheet>
  );
}

export function BreatherPage({ check, room, here, extra, onClose, onAgain }: {
  check: Check; room: RoomState;
  /** this phone runs the session */
  here: boolean; extra?: ReactNode; onClose(): void; onAgain?(): void;
}): ReactElement {
  const nav = useNav();
  const { now } = useRaft();
  const session = useRoomSession(check);
  const backAt = room.breather?.backAt ?? now;
  const later = day.key(backAt) !== day.key(now);
  const stop = (): void => {
    session.act({ type: 'setAside' });
    toast('Set aside. Nothing owed.');
    onClose();
  };
  return (
    <Calm>
      <Screen title="Breather" tone="neutral" back={onClose} backLabel="Close, keep our place"
        footer={here ? <Button size="lg" block onClick={() => session.act({ type: 'resume' })}>We're back</Button> : undefined}>
        <div className="rc-fade flex flex-col items-center gap-5 pt-6 text-center">
          <span aria-hidden="true" className="rc-slow size-36 rounded-pill" style={{ background: 'color-mix(in oklab, var(--oh-ink-2) 20%, transparent)', boxShadow: '0 0 0 14px color-mix(in oklab, var(--oh-ink-2) 9%, transparent)' }} />
          <h2 aria-live="polite" className="mt-4 font-display text-2xl text-balance text-ink">{breatherLine(backAt, now)}</h2>
          <p className="text-ink-2">{BREATHER_LINE}</p>
          <RangeLine />
          <div className="flex flex-col items-center">
            {canHandoff('pet-calm') && <Button variant="ghost" onClick={() => nav.open('pet-calm', '/')}>A few slow breaths</Button>}
            {later && canHandoff('us-calendar', 'new-event') && (
              <Button variant="ghost" onClick={() => handoff({ to: 'us-calendar', action: 'new-event', draft: { title: 'Raft Check', day: day.key(backAt), minutes: 20 } })}>Put it in the Calendar</Button>
            )}
            {here && <Button variant="ghost" onClick={() => session.act({ type: 'toAsk' })}>Skip to the last bit</Button>}
            {onAgain && <Button variant="ghost" onClick={onAgain}>Change the time</Button>}
            <Button variant="ghost" onClick={stop}>Stop here for tonight</Button>
            {extra}
          </div>
          <BiggerThanAnApp />
        </div>
      </Screen>
    </Calm>
  );
}
