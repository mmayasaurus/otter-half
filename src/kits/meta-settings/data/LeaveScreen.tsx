// Putting the Raft away, in three calm steps (spec 3.7 and 6.5). No sound, no movement, both buttons equal.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { LABEL, useNames } from '@/core/copy';
import { now, useConnection, usePartner } from '@/core/sdk';
import { back, go } from '@/core/nav';
import { Button } from '@/core/ui';
import { DAY_MS, longDate } from '../platform/time';
import { HoldButton, InfoNote } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from '../screens/LockerPage';
import { ExportCard } from './ExportCard';
import { PuttingAway, lineFor, sayFarewell } from './PuttingAway';
import { NOTICE_DAYS, leaveRaft, useRaftLife } from './life';

export default function LeaveScreen(): ReactElement {
  const { partner: name } = useNames();
  const alone = usePartner() === null;
  const { online } = useConnection();
  const life = useRaftLife();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (life.state === 'winding-down' && !alone) {
    return (
      <LockerPage key="given" title={str('leave.calm.1.title')} back={() => go('/settings/data', { replace: true })}>
        <PuttingAway life={life} />
      </LockerPage>
    );
  }
  const date = longDate(now() + NOTICE_DAYS * DAY_MS);
  const confirm = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const { ok, reason } = await leaveRaft({ erasePrivateNow: false });
      if (ok && alone) {
        sayFarewell();
        return;
      }
      if (ok) setStep(1); // the panel above takes over; should the notice be called off, the steps start afresh
      else setProblem(reason === 'changed' ? str('leave.calm.joined') : lineFor(reason));
    } catch (err) {
      console.warn('[meta-settings] giving notice', err);
      setProblem(lineFor(undefined));
    }
    setBusy(false);
  };
  let body: ReactElement;
  if (step === 1) {
    body = (
      <>
        <p>{str(alone ? 'leave.calm.1.alone' : 'leave.calm.1.body', { partner: name, date })}</p>
        <div className="mt-6 grid gap-3">
          <Button block variant="secondary" onClick={() => setStep(2)}>{str('leave.calm.continue')}</Button>
          <Button block variant="secondary" onClick={back}>{str('leave.calm.stay')}</Button>
        </div>
      </>
    );
  } else if (step === 2) {
    body = (
      <>
        <p className="mb-4">{str('leave.calm.2.body')}</p>
        <div className="rounded-card border border-line bg-surface"><ExportCard onSaved={() => setStep(3)} /></div>
        <div className="mt-4"><Button block variant="secondary" onClick={() => setStep(3)}>{str('leave.calm.2.without')}</Button></div>
      </>
    );
  } else {
    body = (
      <>
        <p>{str(alone ? 'leave.calm.3.alone' : 'leave.calm.3.body', { date })}</p>
        <div className="mt-6 grid gap-3">
          <HoldButton
            label={str(alone ? 'leave.calm.3.holdAlone' : 'leave.calm.3.hold')} holdMs={2000} disabled={busy || !online}
            onConfirm={() => void confirm()}
          />
          <Button block variant="secondary" onClick={() => go('/settings/data', { replace: true })}>{LABEL.notNow}</Button>
        </div>
        {!online && <InfoNote>{str('offline.needs')}</InfoNote>}
        {problem && <p role="alert" className="mt-3">{problem}</p>}
      </>
    );
  }
  const title = ({ 1: 'leave.calm.1.title', 2: 'leave.calm.2.title', 3: 'leave.calm.3.title' } as const)[step];
  return <LockerPage key={step} title={str(title)} back={step > 1 ? () => setStep(step === 3 ? 2 : 1) : true}>{body}</LockerPage>;
}
