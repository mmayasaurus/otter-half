// One board as the tide found it. To look at, and to pin things back from (spec 3.9).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Countdown, EmptyState, Screen, formatDay } from '@/core/ui';
import { Planks } from './Board';
import { BoardItem } from './BoardItem';
import { washViewer } from './boardUi';
import { useBoard } from './context';
import { ItemViewer } from './ItemViewer';
import { colorOf, nameOf, newestPinFirst } from './items';
import { BOARD_W, boardHeight } from './layout';
import { labelOf } from './store';
import type { Wash } from './types';
import { UNDO_MS, canUndo, washedItems } from './wash';

const MAX_CANVASES = 12;

export function WashPage({ wash }: { wash: Wash }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const { me, partner, items, byId, online, store } = useBoard();
  const body = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ width: 360, top: 0, height: 600 });
  const [openId, setOpenId] = useState<string | null>(null);
  const [undoable, setUndoable] = useState(() => canUndo(wash, now()));
  const [busy, setBusy] = useState(false);
  const pins = useMemo(() => washedItems(items, wash.id).sort(newestPinFirst), [items, wash.id]);
  const ranks = useMemo(() => new Map([...pins].sort((a, b) => a.z - b.z).map((p, i) => [p.id, i + 1])), [pins]);
  const scale = view.width / BOARD_W;
  const near = useMemo(
    () => new Set(pins.filter((p) => p.kind === 'doodle').map((p) => ({ id: p.id, off: Math.abs(p.y * scale - view.top - view.height / 2) })).filter((p) => p.off < view.height * 2).sort((a, b) => a.off - b.off).slice(0, MAX_CANVASES).map((p) => p.id)),
    [pins, scale, view],
  );

  // A link to a pin that was washed since lands here, with that pin open.
  useEffect(() => {
    if (!washViewer.id) return;
    setOpenId(washViewer.id);
    washViewer.id = '';
  }, []);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const measure = (): void => setView({ width: el.clientWidth, top: el.scrollTop, height: el.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const undo = async (): Promise<void> => {
    setBusy(true);
    const ok = await store.undoWash(wash.id);
    setBusy(false);
    if (ok) nav.go('/', { replace: true });
  };
  const gone = pins.length === 0;
  return (
    <Screen
      title={labelOf(wash)} subtitle={`Taken by the tide · ${formatDay(wash.at)}`} padded={gone} bodyRef={body}
      onBodyScroll={(e) => {
        const top = e.currentTarget.scrollTop;
        if (Math.abs(top - view.top) > view.height / 4) setView({ ...view, top });
      }}
      footer={
        gone ? undefined : undoable ? (
          <div className="flex flex-col items-center gap-1.5">
            <Button block loading={busy} disabled={!online} onClick={() => void undo()}>Bring the whole board back</Button>
            <p className="text-sm text-ink-2">
              {online ? <>for another <Countdown to={wash.at + UNDO_MS} format="short" onEnd={() => setUndoable(false)} /></> : 'The tide needs a connection.'}
            </p>
          </div>
        ) : (
          <p className="text-center text-sm text-ink-2">Single pins can still go back on the board. Open one to pin it back.</p>
        )
      }
    >
      {gone ? (
        <EmptyState icon="📌" title="All back on the board" body="Nothing from this board is left out here." action={<Button onClick={() => nav.go('/', { replace: true })}>Open the board</Button>} />
      ) : (
        <div className="usb-planks relative isolate overflow-hidden" style={{ height: Math.max(wash.height, boardHeight(pins)) * scale }} data-washed={pins.length}>
          <Planks />
          {pins.map((pin) => (
            <BoardItem
              key={pin.id} item={pin} scale={scale} rank={ranks.get(pin.id) ?? 1} near={near.has(pin.id)} fresh={false} wrapped={false} untying={false} selected={false} lifted={false} move={null}
              by={nameOf(pin.by, me, partner)} color={colorOf(pin.by, me, partner)} drawing={null} still={still} quiet onOpen={setOpenId}
            />
          ))}
        </div>
      )}
      <ItemViewer
        item={openId ? (byId.get(openId) ?? null) : null} onClose={() => setOpenId(null)}
        onLeave={(then) => { setOpenId(null); then(); }} onArrange={() => setOpenId(null)}
      />
    </Screen>
  );
}
