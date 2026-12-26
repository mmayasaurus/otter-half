// Lullaby Count, from inside Lantern Hour: four slow rounds, then back to the lantern. Kept to myself.
import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, Screen } from '@/core/ui';
import { BreathPacer, getPattern, lengthsFor, takeLeftover, toCare } from '@/kits/pet-calm-kit';
import { MODULE } from '../constants';
import { LANTERN_COPY } from '../content/lantern';
import '../components/rituals.css';
import { logBedtimeCare } from '../data/care';
import { useRitual } from '../ritual';
import { quietly, useOnce } from './shared';

const RESUME = 'pet-rituals.lullaby';

export function Lullaby(): ReactNode {
  const nav = useNav();
  const { me, carried, held, toastCare } = useRitual();
  const [round, setRound] = useState(0);
  const [over, setOver] = useState(false);
  const pattern = getPattern('lullaby-count');
  const log = useCallback(async (s: { counted: boolean; minutes: number }, quiet: boolean) => {
    const care = toCare(s, { kind: 'breath' as const, source: MODULE, refId: pattern.id });
    if (!care) return;
    const result = await logBedtimeCare({ ...care, label: LANTERN_COPY.lullaby, share: 'me' }, held);
    if (!quiet) toastCare(result);
  }, [held, pattern.id, toastCare]);
  useOnce(() => {
    const left = takeLeftover(RESUME);
    if (left) quietly('an earlier lullaby', log(left, true));
  });
  return (
    <Screen night title={LANTERN_COPY.lullaby} scroll={false} back
      footer={over && (
        <div className="flex flex-col gap-1">
          <Button block size="lg" onClick={() => nav.go(`/lantern${carried}`, { replace: true })}>{LANTERN_COPY.back}</Button>
          {round === 0 && <Button block variant="ghost" onClick={() => { setRound(1); setOver(false); }}>{LANTERN_COPY.again}</Button>}
        </div>
      )}>
      <div className="rt-lullaby flex min-h-0 flex-1 flex-col">
        <BreathPacer key={round} pattern={pattern} seconds={lengthsFor(pattern)[0].seconds} otters={[me.id]} controls="minimal" resumeKey={RESUME}
          onDone={(s) => { setOver(true); quietly('a lullaby', log(s, false)); }} />
      </div>
    </Screen>
  );
}
