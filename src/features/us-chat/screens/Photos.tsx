// Every photo of the loaded months, newest first; older months load at the end (spec 3.9).
import { useEffect, useMemo, useRef, type ReactElement } from 'react';
import { blobs } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton, Spinner, formatDay } from '@/core/ui';
import type { MonthKey } from '../model';
import { t } from '../content/copy';
import { background } from '../data/env';
import { useThread } from '../data/useThread';
import { monthLabel } from '../logic/months';
import { Thumb } from '../ui/PhotoGrid';
import type { ViewerPhoto } from './PhotoViewer';

export function Photos({ photos, nameOf, onOpen, onSend }: { photos: ViewerPhoto[]; nameOf(p: ViewerPhoto): string; onOpen(p: ViewerPhoto): void; onSend(): void }): ReactElement {
  const { view, store } = useThread();
  const end = useRef<HTMLDivElement>(null);
  const near = useRef(false);
  const months = useMemo(() => {
    const out: Array<{ m: MonthKey; list: ViewerPhoto[] }> = [];
    for (const p of photos) {
      if (out.at(-1)?.m !== p.msg.m) out.push({ m: p.msg.m, list: [] });
      out.at(-1)!.list.push(p);
    }
    return out;
  }, [photos]);

  const more = view.primed && !view.atBeginning && !view.blocked && !view.loading;
  const ask = useRef(() => {});
  ask.current = () => {
    if (more && near.current) background('loading older photos', store.loadOneOlder());
  };
  useEffect(() => {
    if (!end.current) return;
    const io = new IntersectionObserver((entries) => {
      near.current = entries.some((e) => e.isIntersecting);
      ask.current();
    }, { rootMargin: '600px' });
    io.observe(end.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => ask.current(), [view]);

  const none = photos.length === 0 && view.primed && (view.atBeginning || view.blocked);
  return (
    <Screen title="Photos">
      {none ? <EmptyState icon="📷" title={t('photos.empty')} action={<Button onClick={onSend}>Send a photo</Button>} /> : null}
      {photos.length === 0 && !none ? <div className="grid grid-cols-3 gap-1">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={104} className="rounded-xl" />)}</div> : null}
      {months.map(({ m, list }) => (
        <section key={m} className="mb-5">
          <h2 className="mb-2 font-display text-lg font-semibold text-ink">{monthLabel(m)}</h2>
          <div className="grid grid-cols-3 gap-1">
            {list.map((p) => (
              <button key={p.key} type="button" onClick={() => onOpen(p)} className="aspect-square overflow-hidden rounded-xl bg-surface-2 active:opacity-80">
                <Thumb url={blobs.url(p.photo.thumb)} alt={p.msg.d.text || t('photo.alt', { name: nameOf(p), day: formatDay(p.msg.d.at) })} />
              </button>
            ))}
          </div>
        </section>
      ))}
      <div ref={end} className="flex min-h-10 flex-col items-center justify-center gap-1 text-center text-sm text-ink-2">
        {view.loading && photos.length ? <Spinner label="Looking further back" /> : null}
        {view.blocked ? (
          <>
            <p>{t('thread.olderOffline')}</p>
            <Button variant="ghost" size="sm" onClick={() => background('loading older photos', store.loadOneOlder())}>{t('thread.retry')}</Button>
          </>
        ) : null}
      </div>
    </Screen>
  );
}
