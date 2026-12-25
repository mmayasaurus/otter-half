// Drift Board: routes, presence and the daily tidy-up.
import './board.css';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { blobs, connection, db, now, setPresence, useConnection } from '@/core/sdk';
import { Screen, Skeleton, toast } from '@/core/ui';
import { WaveLanding, useKeepsakes } from '@/kits/us-common-kit';
import { Archive } from './Archive';
import { Board } from './Board';
import { viewerStack, washViewer } from './boardUi';
import { BoardProvider, useBoard } from './context';
import { COPY } from './content/copy';
import { DoodlePad } from './DoodlePad';
import { GiftPad } from './GiftPad';
import { sweep } from './housekeeping';
import { openedInk } from './inkStore';
import { itemPath } from './items';
import { ListView } from './ListView';
import { NoteEditor } from './NoteEditor';
import { WashPage } from './WashPage';

const VIEWERS = ['/note/:id', '/doodle/:id', '/photo/:id', '/sticker/:id'];
const SWEPT = 'us-board.swept';
const SWEEP_AFTER = 20_000;

export default function App(): ReactElement {
  return (
    <BoardProvider>
      <Whereabouts />
      <Tidy />
      <Routes />
      <WaveLanding />
    </BoardProvider>
  );
}

function Routes(): ReactElement {
  const nav = useNav();
  const drawId = nav.match('/doodle/:id/draw')?.id;
  const editId = nav.match('/note/:id/edit')?.id;
  const washId = nav.match('/wash/:id')?.id;
  if (nav.path === '/list') return <ListView />;
  if (nav.path === '/note/new') return <NoteEditor />;
  if (nav.path === '/gift') return <GiftPad />;
  if (nav.path === '/archive') return <Archive />;
  if (washId) return <Washed key={washId} id={washId} />;
  if (drawId) return <Drawing key={drawId} id={drawId} />;
  if (editId) return <Editing key={editId} id={editId} />;
  const viewed = VIEWERS.map((p) => nav.match(p)?.id).find(Boolean);
  if (viewed || nav.path === '/') {
    return (
      <>
        <Board />
        {viewed && <OpenLink key={nav.path} id={viewed} />}
      </>
    );
  }
  return <Elsewhere />;
}

/** True once a document that is not here can be called gone, rather than on its way. */
function useMissing(found: boolean, loading: boolean): boolean {
  const { syncing } = useConnection();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (found || loading || syncing) return setMissing(false);
    const timer = setTimeout(() => setMissing(true), 1500);
    return () => clearTimeout(timer);
  }, [found, loading, syncing]);
  return missing;
}
function useGone(found: boolean, loading: boolean): void {
  const nav = useNav();
  const missing = useMissing(found, loading);
  useEffect(() => {
    if (!missing) return;
    toast(COPY.gone, { key: 'us-board.gone' });
    nav.go('/', { replace: true });
  }, [missing, nav]);
}
function Blank({ title }: { title: string }): ReactElement {
  return <Screen title={title}><Skeleton variant="card" height={260} /></Screen>;
}
function Elsewhere(): ReactElement {
  const nav = useNav();
  useEffect(() => nav.go('/', { replace: true }), [nav]);
  return <Blank title="Drift Board" />;
}

/**
 * A link, a reload or an inbox line that points at one pin: put the board under it first, so "back" from the pin
 * is always the board. Washed pins open on the page of their wash.
 */
function OpenLink({ id }: { id: string }): null {
  const nav = useNav();
  const { byId, loading } = useBoard();
  const item = byId.get(id);
  useGone(!!item, loading);
  useEffect(() => {
    if (!item) return;
    if (item.washId && !item.deletedAt) {
      washViewer.id = item.id;
      nav.go(`/wash/${item.washId}`, { replace: true });
      return;
    }
    const path = itemPath(item);
    if (viewerStack.path === nav.path && path === nav.path) return;
    nav.go('/', { replace: true });
    viewerStack.path = path;
    nav.go(path);
  }, [item, nav]);
  return null;
}

function Drawing({ id }: { id: string }): ReactElement {
  const { byId, loading } = useBoard();
  const item = byId.get(id);
  const doodle = item?.kind === 'doodle' ? item : undefined;
  // The sheet stays open even if its pin vanishes for good while I draw.
  const last = useRef(doodle);
  if (doodle) last.current = doodle;
  useGone(!!last.current, loading);
  return last.current ? <DoodlePad item={last.current} /> : <Blank title="Doodle" />;
}

function Editing({ id }: { id: string }): ReactElement {
  const { me, byId, loading } = useBoard();
  const item = byId.get(id);
  const note = item?.kind === 'note' && item.by === me.id ? item : undefined;
  useGone(!!note, loading);
  return note ? <NoteEditor note={note} /> : <Blank title="Edit note" />;
}

function Washed({ id }: { id: string }): ReactElement {
  const { washes, washesLoading } = useBoard();
  const wash = washes.find((w) => w.id === id);
  useGone(!!wash, washesLoading);
  return wash ? <WashPage wash={wash} /> : <Blank title="Washed board" />;
}

/** Only ever "on the board" or "in this doodle"; a doodle note being drawn shows nothing. */
function Whereabouts(): null {
  const nav = useNav();
  const drawing = nav.match('/doodle/:id/draw')?.id;
  const looking = nav.path === '/' || nav.path === '/list' || VIEWERS.some((p) => nav.path !== '/note/new' && nav.match(p));
  const where = drawing ? `doodle:${drawing}` : looking ? 'board' : null;
  useEffect(() => setPresence({ usBoard: where }), [where]);
  useEffect(() => () => setPresence({ usBoard: null }), []);
  return null;
}

/** Once a day, well after the board has opened, and only when this phone is up to date. */
function Tidy(): null {
  const { me, today } = useBoard();
  const { online, syncing } = useConnection();
  const kept = useKeepsakes({ includeHidden: true });
  const latest = useRef(kept);
  latest.current = kept;
  const ready = online && !syncing;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      try {
        if (localStorage.getItem(SWEPT) === today) return;
        localStorage.setItem(SWEPT, today);
      } catch {
        return; // without a guard it would run on every visit
      }
      const shown = new Set(latest.current.flatMap((k) => k.photos ?? []));
      void sweep(
        {
          me: me.id, now, fetch: (coll) => db.fetch(coll), batch: async (ops) => void (await db.batch(ops)), removeBlob: (id) => blobs.remove(id), keptBlob: (id) => shown.has(id),
          caughtUp: () => connection.get().online && !connection.get().syncing,
        },
        [...openedInk],
      );
    }, SWEEP_AFTER);
    return () => clearTimeout(timer);
  }, [ready, today, me.id]);
  return null;
}
