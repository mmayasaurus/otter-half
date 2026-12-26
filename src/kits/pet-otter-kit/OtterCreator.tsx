// The creator's public face: a small wrapper that loads the real panel when it is first shown, or earlier when a
// feature asks for it. A failed load is not remembered, so it can be tried again without reloading the page.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Button, Skeleton } from '@/core/ui';
import { CREATOR_TEXT as T } from './content';
import type { OtterCreatorProps } from './types';

let panel: ComponentType<OtterCreatorProps> | undefined;
let loading: Promise<void> | undefined;

/** Resolves when the creator can be shown without a connection. Safe to call often; a failed call can be repeated. */
export function loadCreator(): Promise<void> {
  loading ??= import('./CreatorPanel').then(
    (m) => { panel = m.default; },
    (err: unknown) => { loading = undefined; throw err; },
  );
  return loading;
}

/** Name, pronouns, coat, features and leaning for one otter. Controlled: it never saves. */
export function OtterCreator(props: OtterCreatorProps): ReactNode {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(() => (panel ? 'ready' : 'loading'));
  const shown = useRef(false);
  const load = useCallback(() => {
    if (panel) return;
    setState('loading');
    const done = (next: 'ready' | 'failed'): void => { if (shown.current) setState(next); };
    loadCreator().then(() => done('ready'), () => done('failed'));
  }, []);
  useEffect(() => {
    shown.current = true;
    load();
    return () => { shown.current = false; };
  }, [load]);

  const Panel = panel;
  if (Panel) return <Panel {...props} />;
  if (state !== 'failed') return <Skeleton height={props.compact ? 160 : 260} />;
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-surface-2 p-4">
      <p className="m-0 text-ink">{T.missing}</p>
      <Button size="sm" variant="secondary" onClick={load}>{T.tryAgain}</Button>
    </div>
  );
}
