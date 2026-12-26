// Routes of Chat, and the few things that must run for as long as any of its screens is open (spec 3).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useConnection, useSpace } from '@/core/sdk';
import { useUs } from '@/kits/us-common-kit';
import { useDraftSync } from './data/composer';
import { setLive } from './data/env';
import { usePartnerHere } from './data/live';
import { useOutboxPump } from './data/outbox';
import { useThread } from './data/useThread';
import { isMonthKey } from './logic/months';
import { isUnsent } from './model';
import type { Msg } from './model';
import { PhotoViewer } from './screens/PhotoViewer';
import type { ViewerPhoto } from './screens/PhotoViewer';
import { Photos } from './screens/Photos';
import { Saved } from './screens/Saved';
import { Search } from './screens/Search';
import { Settings } from './screens/Settings';
import { Thread } from './screens/Thread';

const photosOf = (msg: Msg): ViewerPhoto[] => (isUnsent(msg.d) ? [] : (msg.d.photos ?? []).map((photo, n) => ({ key: `${msg.id}.${n}`, msg, n, photo })));

export default function App(): ReactElement | null {
  const nav = useNav();
  const { me, partner, profile } = useUs();
  const space = useSpace();
  const { online } = useConnection();
  const here = usePartnerHere();
  // The send functions read these; a layout effect keeps them right before anything can be tapped.
  useLayoutEffect(() => setLive({ online, partnerInThread: here.inThread }), [online, here.inThread]);
  const draftReady = useDraftSync();
  useOutboxPump(online);
  const { view, store } = useThread();

  const ref = nav.match('/message/:ref');
  const message = nav.match('/m/:month/:id');
  const photo = nav.match('/photo/:month/:id/:n');
  const goodMessage = message && isMonthKey(message.month) ? { m: message.month!, id: message.id! } : null;
  const screen = nav.match('/search') ? 'search' : nav.match('/saved') ? 'saved' : nav.match('/photos') ? 'photos' : nav.match('/settings') ? 'settings'
    : nav.path === '/' || goodMessage ? 'thread' : photo && isMonthKey(photo.month) ? 'photo' : null;

  // Other modules link to a message as one id; anything unknown is simply the thread.
  let redirect: string | null = null;
  if (screen === null) {
    const dot = ref?.ref?.indexOf('.') ?? -1;
    const m = ref?.ref?.slice(0, dot);
    const id = ref?.ref?.slice(dot + 1);
    redirect = dot > 0 && isMonthKey(m) && id ? `/m/${m}/${id}` : '/';
  }
  const { go } = nav;
  useEffect(() => {
    if (redirect) go(redirect, { replace: true });
  }, [redirect, go]);

  // The viewer lies over whichever screen it was opened from.
  const [under, setUnder] = useState<'thread' | 'photos'>('thread');
  if (screen === 'photos' && under !== 'photos') setUnder('photos');
  if ((screen === 'thread' || screen === 'search' || screen === 'saved') && under !== 'thread') setUnder('thread');
  const base = screen === 'photo' ? under : screen;

  const gallery = useMemo(() => [...view.messages].reverse().flatMap(photosOf), [view.messages]);
  const open = photo ? store.get(photo.id!) : undefined;
  const shown = screen !== 'photo' ? [] : under === 'photos' ? gallery : open ? photosOf(open) : [];
  const index = shown.findIndex((p) => p.key === `${photo?.id}.${photo?.n}`);
  const [reached, setReached] = useState<string | null>(null);
  const photoKey = photo ? `${photo.month}/${photo.id}` : null;
  useEffect(() => {
    if (!photoKey || !view.primed) return;
    const [m = '', id = ''] = photoKey.split('/');
    let gone = false;
    const done = (): void => {
      if (!gone) setReached(photoKey);
    };
    store.reach(m, id).then(done, done);
    return () => {
      gone = true;
    };
  }, [photoKey, view.primed, store]);
  // Unsent while it was open, or a link to something that is not there.
  useEffect(() => {
    if (screen === 'photo' && index < 0 && reached === photoKey) go('/', { replace: true });
  }, [screen, index, reached, photoKey, go]);

  const target = useRef(goodMessage);
  if (screen === 'thread') target.current = goodMessage;
  // Once the message is on the screen its address has done its job: the entry becomes the thread itself, so the first
  // Back leaves Chat (or returns to Search) instead of opening the thread a second time.
  const onMessage = useRef(false);
  onMessage.current = goodMessage !== null;
  const shownTarget = useCallback(() => {
    if (onMessage.current) go('/', { replace: true });
  }, [go]);
  const [pick, setPick] = useState(false);
  const picked = useCallback(() => setPick(false), []);
  const nameOf = (msg: Msg): string => (msg.by === me.id ? me.name : partner?.name ?? 'your partner');
  const toPhoto = (msg: Msg, n: number): void => go(`/photo/${msg.m}/${msg.id}/${n}`);

  return (
    <>
      <div className="contents" inert={screen === 'photo' && index >= 0}>
        {base === 'thread' ? (
          <Thread
            me={me} partner={partner} space={space} online={online} here={here} apart={profile.apartMode && partner !== null}
            target={target.current} onTarget={shownTarget} active={screen === 'thread'} draftReady={draftReady} pickPhotos={pick} onPicked={picked} onPhoto={toPhoto}
          />
        ) : null}
        {base === 'photos' ? (
          <Photos
            photos={gallery} nameOf={(p) => nameOf(p.msg)} onOpen={(p) => toPhoto(p.msg, p.n)}
            onSend={() => {
              setPick(true);
              go('/', { replace: true });
            }}
          />
        ) : null}
        {base === 'search' ? <Search me={me} partner={partner} /> : null}
        {base === 'saved' ? <Saved me={me} partner={partner} /> : null}
        {base === 'settings' ? <Settings me={me} /> : null}
      </div>
      {index >= 0 ? (
        <PhotoViewer
          photos={shown} index={index} nameOf={nameOf} onClose={nav.back}
          onIndex={(i) => {
            const next = shown[i];
            if (next) go(`/photo/${next.msg.m}/${next.msg.id}/${next.n}`, { replace: true });
          }}
          onGoTo={under === 'photos' ? (msg) => go(`/m/${msg.m}/${msg.id}`, { replace: true }) : undefined}
        />
      ) : null}
    </>
  );
}
