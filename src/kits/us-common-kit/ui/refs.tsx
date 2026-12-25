// Opening a ref and showing one as a pill (spec 3.4, 4.4).
import type { ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { go } from '@/core/nav';
import { now } from '@/core/sdk';
import { useFeature } from '@/core/registry';
import { cx, renderIcon } from '@/core/ui';
import { refKey } from '../ids';
import { refLink } from '../refLink';
import type { UsRef } from '../types';

const OPEN_THREAD = 'us-common-kit.openThread';
const OPEN_THREAD_MS = 10_000;

/** Go to where a ref lives. `thread: true` also opens its comments once the screen has mounted. */
export function openRef(ref: UsRef, o: { thread?: boolean } = {}): void {
  if (o.thread) {
    try {
      sessionStorage.setItem(OPEN_THREAD, JSON.stringify({ key: refKey(ref), at: now() }));
    } catch (error) {
      // Private windows can refuse storage: the screen still opens, only without its comments.
      console.warn('us-common-kit: could not remember which thread to open', error);
    }
  }
  go(refLink(ref));
}

/** Was this thread asked for in the last ten seconds? Answers true once. */
export function takeOpenThread(key: string): boolean {
  try {
    const raw = sessionStorage.getItem(OPEN_THREAD);
    if (!raw) return false;
    const ask = JSON.parse(raw) as { key?: string; at?: number };
    const fresh = typeof ask.at === 'number' && now() - ask.at < OPEN_THREAD_MS;
    if (fresh && ask.key !== key) return false;
    sessionStorage.removeItem(OPEN_THREAD);
    return fresh;
  } catch {
    return false;
  }
}

/** A pill for something that lives in another feature. Plain text when that feature is not installed. */
export function RefChip({ target, size = 'md', onPress }: { target: UsRef; size?: 'sm' | 'md'; onPress?(): void }): ReactElement {
  const { feature } = useFeature(target.module);
  const icon = target.emoji || feature?.icon;
  const body = (
    <>
      {icon ? <span aria-hidden="true" className="shrink-0 leading-none">{renderIcon(icon)}</span> : null}
      <span className="min-w-0 truncate">{target.title}</span>
    </>
  );
  const pill = cx('inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-pill font-bold', size === 'sm' ? 'min-h-7 px-2.5 text-[0.8125rem]' : 'min-h-9 px-3 text-sm');
  if (!feature && !onPress) return <span className={cx(pill, 'text-ink-3')}>{body}</span>;
  return (
    <button type="button" className="group inline-flex min-h-11 max-w-full min-w-0 items-center" onClick={onPress ?? (() => openRef(target))}>
      <span className={cx(pill, 'border border-line-strong/60 bg-surface-2 text-ink transition-transform duration-150 group-active:scale-95 motion-reduce:transition-none')}>
        {body}
        <ChevronRight className="size-3.5 shrink-0 text-ink-3" strokeWidth={3} aria-hidden="true" />
      </span>
    </button>
  );
}
