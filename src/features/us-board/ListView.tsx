// The same pins as a plain list (spec 3.2): for screen readers, large text and anyone who likes it better.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Badge, Button, EmptyState, ListRow, Menu, Skeleton, formatDay } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import { Banner, BoardFrame, useOffline } from './BoardFrame';
import { newDoodle, requestReveal } from './boardUi';
import { useBoard, useSettleInbox } from './context';
import { COPY, KIND_EMOJI } from './content/copy';
import { ItemViewer } from './ItemViewer';
import { itemTitle, nameOf } from './items';
import type { Item } from './types';

const SEEN_AFTER = 1500;

function Row({ item, onOpen }: { item: Item; onOpen(item: Item): void }): ReactElement {
  const { me, partner, fresh, wrapped, see, store } = useBoard();
  const row = useRef<HTMLDivElement>(null);
  const isFresh = fresh(item);
  const isWrapped = wrapped(item);
  // In view for a second and a half counts as seen, like on the board; a wrapped one has to be opened.
  useEffect(() => {
    const el = row.current;
    if (!el || !isFresh || isWrapped) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (entry.isIntersecting) timer = setTimeout(() => document.visibilityState === 'visible' && see(item.id), SEEN_AFTER);
    }, { threshold: 0.6 });
    observer.observe(el);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [item.id, isFresh, isWrapped, see]);
  const by = nameOf(item.by, me, partner);
  return (
    <div ref={row} className="flex items-center border-b border-line last:border-b-0" data-row={item.id}>
      <div className="min-w-0 flex-1">
        <ListRow
          leading={isWrapped ? '🎁' : KIND_EMOJI[item.kind]} title={isWrapped ? COPY.giftFrom(by) : itemTitle(item)} subtitle={`${by} · ${formatDay(item.pinnedAt)}`}
          trailing={<>{isFresh && <Badge tone="accent" label={`new from ${by}`}>new</Badge>}<SyncWave pending={item.pending} /></>} onClick={() => onOpen(item)}
        />
      </div>
      <Menu
        label={`Options for ${isWrapped ? COPY.giftFrom(by) : itemTitle(item)}`}
        items={[
          { label: 'Bring to front', icon: '⬆️', onSelect: () => store.toFront(item.id) },
          { label: 'Move to the top', icon: '📌', onSelect: () => store.moveToTop(item) },
          { label: 'Unpin', icon: '🧷', onSelect: () => store.unpin(item) },
        ]}
      />
    </div>
  );
}

export function ListView(): ReactElement {
  const nav = useNav();
  const { onBoard, byId, loading, partner, partnerName, store } = useBoard();
  const offline = useOffline();
  const [openId, setOpenId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  useSettleInbox(true, null);
  useEffect(() => requestReveal(null), []);
  const rows = useMemo(() => [...onBoard].sort((a, b) => b.freshAt - a.freshAt), [onBoard]);
  const onOpen = useCallback((item: Item) => setOpenId(item.id), []);
  const doodle = (): void => {
    const id = store.createDoodle();
    if (!id) return;
    newDoodle.set(id);
    nav.go(`/doodle/${id}/draw`);
  };
  return (
    <BoardFrame mode="list" scroll addOpen={addOpen} setAddOpen={setAddOpen}>
      {offline && <Banner>{COPY.offlineBoard}</Banner>}
      {loading && rows.length === 0 && <Skeleton variant="card" height={220} />}
      {!loading && rows.length === 0 && (
        <EmptyState
          icon="📌" title="A clean board" body={partner ? COPY.emptyBody(partnerName) : `Pin a note, a doodle or a photo. ${COPY.unpaired}`}
          action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => nav.go('/note/new')}>Pin a note</Button><Button variant="secondary" onClick={doodle}>Doodle something</Button></div>}
        />
      )}
      {rows.length > 0 && <div className="mb-20 overflow-hidden rounded-card bg-surface shadow-card">{rows.map((item) => <Row key={item.id} item={item} onOpen={onOpen} />)}</div>}
      <ItemViewer
        item={openId ? (byId.get(openId) ?? null) : null} onClose={() => setOpenId(null)}
        onLeave={(then) => { setOpenId(null); then(); }}
        onArrange={(id) => { setOpenId(null); requestReveal({ id, how: 'select' }); nav.go('/', { replace: true }); }}
      />
    </BoardFrame>
  );
}
