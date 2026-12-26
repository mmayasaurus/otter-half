// The page itself: sections in the order of the spec (3.1).
import { CalendarPlus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { cx, Fab, Screen, Stack } from '@/core/ui';
import { SyncWave, useUs } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { useJustShown } from '../hooks';
import { useShareMyPresence } from '../presence';
import { CelebrationCard, useCheers } from '../parts/CelebrationCard';
import { CounterCard } from '../parts/CounterCard';
import { Firsts } from '../parts/Firsts';
import { Header } from '../parts/Header';
import { KeyDateStrip } from '../parts/KeyDateStrip';
import { MilestoneStrip } from '../parts/MilestoneStrip';
import { EVEN, HOLDER } from '../parts/narrow';
import { NumbersGrid } from '../parts/NumbersGrid';
import { OnThisDay } from '../parts/OnThisDay';
import { PlacesCard } from '../parts/PlacesCard';
import { SinceSheet } from '../parts/SinceSheet';
import { TogetherSettings } from '../parts/TogetherSettings';

/** The kit's little wave beside a title while something of mine is on its way. */
export function TitleWithSync({ children }: { children: string }): ReactElement {
  const { pendingWrites } = useConnection();
  return <span className="inline-flex items-center gap-2">{children}<SyncWave pending={pendingWrites > 0} /></span>;
}

const CHEER_MS = 1000;

export function UsPage(): ReactElement {
  const { profile } = useUs();
  const nav = useNav();
  const since = profile.togetherSince;
  const [editing, setEditing] = useState(false);
  const [cheering, setCheering] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cheer = useCallback(() => {
    clearTimeout(timer.current);
    setCheering(true);
    timer.current = setTimeout(() => setCheering(false), CHEER_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  useShareMyPresence();
  useCheers(cheer);
  // Setup ends with a button where the counter and the Fab are.
  const justShown = useJustShown();
  const changeDate = (): void => setEditing(true);

  return (
    <Screen title={<TitleWithSync>{COPY.title}</TitleWithSync>}>
      <Stack gap={8} className={cx(HOLDER, EVEN)} onClickCapture={(event) => justShown() && event.stopPropagation()}>
        <Stack gap={4}>
          <Header cheering={cheering} />
          {since ? <CelebrationCard since={since} onCheer={cheer} /> : null}
          <CounterCard onChangeDate={changeDate} />
        </Stack>
        {since ? <MilestoneStrip since={since} /> : null}
        <KeyDateStrip onSince={changeDate} />
        <NumbersGrid />
        <OnThisDay />
        <Firsts />
        <PlacesCard />
        <TogetherSettings />
      </Stack>
      <Fab label={COPY.addDate} icon={CalendarPlus} onClick={() => justShown() || nav.go('/dates/new')} />
      <SinceSheet open={editing} onClose={() => setEditing(false)} />
    </Screen>
  );
}
