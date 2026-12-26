// The lid of the stash (spec 3.8). Closed means closed: nothing about what is inside is in the document, on any
// stash address. Whether it is up is component state and is never stored.
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { sfx } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { Button } from '@/core/ui';
import { KEY, LID_IDLE_MS } from '../constants';
import { COPY } from '../copy';
import { TabScreen } from '../screens/Tabs';
import { announce } from './common';
import { Chest } from './Parcel';

/** Mounted only on stash addresses, so leaving them is one of the ways it closes. */
export function Lid({ children }: { children: ReactNode }): ReactElement {
  const [cover] = useMySetting<boolean>(KEY.cover, true);
  const [lifted, setLifted] = useState(false);
  const fell = useRef(false);
  const up = cover && lifted;
  const close = useCallback((): void => {
    fell.current = true;
    // At once, before the phone takes its picture for the app switcher.
    flushSync(() => setLifted(false));
    announce(COPY.lid.covered);
  }, []);

  useEffect(() => {
    if (!up) return;
    let timer = setTimeout(close, LID_IDLE_MS);
    const stir = (): void => {
      clearTimeout(timer);
      timer = setTimeout(close, LID_IDLE_MS);
    };
    const hidden = (): void => {
      if (document.visibilityState === 'hidden') close();
    };
    document.addEventListener('visibilitychange', hidden);
    document.addEventListener('pointerdown', stir, true);
    document.addEventListener('keydown', stir, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hidden);
      document.removeEventListener('pointerdown', stir, true);
      document.removeEventListener('keydown', stir, true);
    };
  }, [up, close]);

  if (!cover || lifted) return <>{children}</>;
  return (
    <Closed
      takeFocus={fell.current}
      onLift={() => {
        fell.current = false;
        sfx.play('place', { volume: 0.4 });
        setLifted(true);
      }}
    />
  );
}

function Closed({ onLift, takeFocus }: { onLift(): void; takeFocus: boolean }): ReactElement {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (takeFocus) button.current?.focus();
  }, [takeFocus]);
  return (
    <TabScreen tab="stash">
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 py-6 text-center" data-lid="closed">
        <Chest open={false} />
        <h2 className="font-display text-3xl font-semibold text-ink">{COPY.lid.title}</h2>
        <Button ref={button} size="lg" onClick={onLift}>{COPY.lid.lift}</Button>
        <p className="max-w-80 text-sm text-ink-2">{COPY.lid.note}</p>
      </div>
    </TabScreen>
  );
}
