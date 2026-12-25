import { CloudOff } from 'lucide-react';

/** One quiet line about the signal, above the scene. */
export function Banner({ children }: { children: string }) {
  return (
    <p role="status" className="flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2 text-sm text-ink-2">
      <CloudOff aria-hidden="true" className="size-4 shrink-0" />{children}
    </p>
  );
}
