import { useState } from 'react';
import type { ReactElement } from 'react';
import { useNames } from '@/core/copy';
import { useAshore } from '@/core/days';
import { Button, Chip, Stepper } from '@/core/ui';
import { weekdayDateOf } from '../platform/time';
import { InfoNote, useSave } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

const CHOICES = [1, 3, 7, 14] as const;

export default function Away(): ReactElement {
  const { ashore, until, length, set } = useAshore();
  const { partner } = useNames();
  const { save, line } = useSave();
  const [days, setDays] = useState(3);
  const [longer, setLonger] = useState(false);
  // From the present return date, one day on: the choice for a new break could bring the date closer.
  const stayLonger = () => {
    setDays(Math.min(14, (length ?? 1) + 1));
    setLonger(true);
  };
  const leave = () => {
    save(() => set(days));
    setLonger(false);
  };
  const picker = (
    <>
      <p id="away-how" className="lk-label mb-2 mt-5">{str('away.howLong')}</p>
      <div role="group" aria-labelledby="away-how" className="mb-4 flex flex-wrap gap-2">
        {CHOICES.map((n) => <Chip key={n} selected={days === n} onClick={() => setDays(n)}>{str(`away.${n}`)}</Chip>)}
      </div>
      <Stepper label={str('away.days')} min={1} max={14} value={days} onChange={setDays} />
      <div className="mt-5"><Button block onClick={leave}>{str('away.go')}</Button></div>
    </>
  );
  return (
    <LockerPage title={str('away.title')}>
      <h2 className="text-xl">{ashore && until ? str('away.until', { date: weekdayDateOf(until) }) : str('away.lead')}</h2>
      {ashore && !longer ? (
        <div className="mt-5 grid gap-3">
          <Button block onClick={() => save(() => set(null))}>{str('away.back')}</Button>
          <Button block variant="secondary" onClick={stayLonger}>{str('away.longer')}</Button>
        </div>
      ) : picker}
      {line}
      <InfoNote tone="calm">{str('away.note', { partner })}</InfoNote>
    </LockerPage>
  );
}
