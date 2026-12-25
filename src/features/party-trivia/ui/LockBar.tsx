import { Button } from '@/core/ui';

/** The one way to commit an answer: a second, deliberate tap. */
export function LockBar({ ready, busy, onLock, secondary }: {
  ready: boolean; busy?: boolean; onLock: () => void; secondary?: { label: string; onPress: () => void; disabled?: boolean };
}) {
  return (
    <div className="flex w-full flex-col gap-2">
      <Button size="lg" block disabled={!ready} loading={busy} onClick={onLock}>Lock in</Button>
      {secondary ? <Button variant="ghost" block disabled={secondary.disabled || busy} onClick={secondary.onPress}>{secondary.label}</Button> : null}
    </div>
  );
}
