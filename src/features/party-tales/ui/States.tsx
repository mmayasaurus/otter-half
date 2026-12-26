// What a screen shows when there is no page to show (spec 3.13).
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { PUT_BACK, READER, TALE, TITLE } from '../strings';

export function PageSkeleton({ title = TITLE }: { title?: string }): JSX.Element {
  return (
    <Screen title={title}>
      <Skeleton variant="card" height="10rem" />
      <Skeleton variant="text" lines={5} className="mt-5" />
    </Screen>
  );
}

export function Resting({ stale = false }: { stale?: boolean }): JSX.Element {
  const nav = useNav();
  return (
    <Screen title={TITLE} back={() => nav.go('/', { replace: true })}>
      <EmptyState icon="🌙" title={stale ? TALE.stale : TALE.resting} action={<Button onClick={() => nav.go('/', { replace: true })}>{TALE.toShelf}</Button>} />
    </Screen>
  );
}

export function StuckPage({ onRetry }: { onRetry: () => void }): JSX.Element {
  return (
    <Screen title={TITLE}>
      <EmptyState icon="📖" title={READER.stuck} action={<Button onClick={onRetry}>{READER.unstick}</Button>} />
    </Screen>
  );
}

export function BackOnShelf({ taleId }: { taleId?: string | undefined }): JSX.Element {
  const nav = useNav();
  const lobby = (): void => nav.go('/', { replace: true });
  return (
    <Screen title={TITLE} back={lobby}>
      <EmptyState icon="📚" title={PUT_BACK.gone} action={(
        <div className="flex w-full flex-col gap-2">
          {taleId ? <Button block onClick={() => nav.go(`/tale/${taleId}`, { replace: true })}>{TALE.toTale}</Button> : null}
          <Button block variant={taleId ? 'ghost' : 'primary'} onClick={lobby}>{TALE.toShelf}</Button>
        </div>
      )} />
    </Screen>
  );
}
