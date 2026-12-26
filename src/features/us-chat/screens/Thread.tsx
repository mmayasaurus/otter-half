// The thread (spec 3.1): rows, reading place, jumps, live arrivals, and the message box.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { WifiOff } from 'lucide-react';
import { haptics } from '@/core/fx';
import { dailySeed } from '@/core/gamekit';
import { db, onSyncError, useDoc } from '@/core/sdk';
import type { Member, Space } from '@/core/sdk';
import { day, useInbox, useToday } from '@/core/services';
import { Button, EmptyState, PartnerGate, Screen, Skeleton, confirmDialog, toast } from '@/core/ui';
import { useHandoff } from '@/kits/us-common-kit';
import { COLL, FEATURE, isUnsent } from '../model';
import type { ChatMessage, MonthKey, Msg, SharedCursor } from '../model';
import { t } from '../content/copy';
import { emptyLine } from '../content/empty';
import { composer } from '../data/composer';
import { advance, flushCursor, readSoFar, useCursorReady, useMyCursor } from '../data/cursors';
import { useEar, useNow } from '../data/ear';
import { background } from '../data/env';
import { useChatSound, usePublishInThread, useTyping } from '../data/live';
import type { PartnerHere } from '../data/live';
import { dropMark, toggleMark, useMarks } from '../data/marks';
import { useOutbox } from '../data/outbox';
import { healUnsent, replyRef, scrubQuotes, sendTap, setReaction, unsend, wasSentHere } from '../data/send';
import { useThread } from '../data/useThread';
import { detectLate, newTailIds, showSeen, snapshotOf } from '../logic/cursor';
import type { Snapshot } from '../logic/cursor';
import { dayLookup } from '../logic/days';
import { needsHeal } from '../logic/edit';
import type { MenuAction } from '../logic/edit';
import { monthLabel } from '../logic/months';
import { honestQuote } from '../logic/quotes';
import { toggle } from '../logic/reactions';
import { buildRows } from '../logic/rows';
import type { Row } from '../logic/rows';
import { Composer } from '../ui/Composer';
import type { ComposerHandle } from '../ui/Composer';
import { EarBanners, EarPrompt } from '../ui/EarBanner';
import { EarSheet } from '../ui/EarSheet';
import { HeaderActions, HeaderTitle } from '../ui/Header';
import { KeepSheet } from '../ui/KeepSheet';
import { MessageList } from '../ui/MessageList';
import type { ListHandle } from '../ui/MessageList';
import { MessageMenu } from '../ui/MessageMenu';
import { MessageRow } from '../ui/MessageRow';
import { RowActionsContext } from '../ui/actions';
import type { RowActions } from '../ui/actions';
import { Beginning, DayRow, Floating, LeftForYou, LoadingBubbles, OutboxRow, SystemRow, TypingRow } from '../ui/rows';

export interface Target { m: MonthKey; id: string }

const CAUGHT_UP = '\uffff';
const SURFACED_MS = 15_000;
const OFFLINE_AFTER_MS = 1200;
/** How long a message that was jumped to stays marked. With reduced motion nothing else would take the tint away. */
const FLASH_MS = 2400;

function usePageVisible(): boolean {
  const [on, setOn] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const look = (): void => setOn(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  return on;
}

/** True once the connection has been away for a moment, so opening the app does not flash the line. */
function useAway(online: boolean): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (online) {
      setAway(false);
      return;
    }
    const timer = setTimeout(() => setAway(true), OFFLINE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [online]);
  return away;
}

interface Track { messages: Msg[]; snap: Snapshot; tail: Msg[]; late: string[]; fresh: ReadonlySet<string>; primed: boolean }

export function Thread({ me, partner, space, online, here, apart, target, onTarget, active, draftReady, pickPhotos, onPicked, onPhoto }: {
  me: Member;
  partner: Member | null;
  space: Space;
  online: boolean;
  here: PartnerHere;
  apart: boolean;
  target: Target | null;
  /** the message of a link has been shown, or could not be found */
  onTarget(): void;
  /** nothing covers the thread (the photo viewer does) */
  active: boolean;
  draftReady: boolean;
  /** the gallery's "Send a photo" */
  pickPhotos: boolean;
  onPicked(): void;
  onPhoto(msg: Msg, n: number): void;
}): ReactElement {
  const { view, store } = useThread();
  const { messages } = view;
  const outbox = useOutbox();
  const marks = useMarks();
  const today = useToday();
  const visible = usePageVisible() && active;
  const away = useAway(online);
  const typing = useTyping(here);
  const sound = useChatSound();
  const clock = useNow(30_000);
  const myEar = useEar(me.id, clock);
  const theirEar = useEar(partner?.id, clock);
  const cursorReady = useCursorReady(me.id);
  const myCursor = useMyCursor(me.id);
  const { data: theirCursor } = useDoc<SharedCursor>(COLL.cursors, partner?.id ?? null);
  usePublishInThread(active);

  const list = useRef<ListHandle>(null);
  const box = useRef<ComposerHandle>(null);
  // Sheets hold on to an id and read the message as it is now, so words that are unsent leave them too.
  const [menuFor, setMenuFor] = useState<{ id: string; open: boolean } | null>(null);
  const [keeping, setKeeping] = useState<{ id: string; open: boolean } | null>(null);
  const [earOpen, setEarOpen] = useState(false);
  const [below, setBelow] = useState(0);
  const [surfaced, setSurfaced] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null);
  const [swimming, setSwimming] = useState<MonthKey | null>(null);
  const [wanted, setWanted] = useState<string | null>(null);

  // My place when the screen opened: it decides where "Left for you" goes and then stays put.
  const [readAt, setReadAt] = useState<{ id: string | undefined } | null>(null);
  if (cursorReady && !readAt) setReadAt({ id: readSoFar() });
  const settled = view.primed && readAt !== null;

  // What changed since the last picture of the thread, worked out before the rows are drawn.
  const [track, setTrack] = useState<Track>(() => ({ messages, snap: snapshotOf(messages, view.months), tail: [], late: [], fresh: new Set(), primed: false }));
  if (track.messages !== messages || track.primed !== settled) {
    const live = track.primed && track.messages !== messages;
    const tail = live ? newTailIds(track.snap, messages) : [];
    setTrack({
      messages, snap: snapshotOf(messages, view.months), primed: settled, tail, late: live ? detectLate(track.snap, messages, me.id) : [],
      fresh: tail.length ? new Set([...track.fresh, ...tail.map((x) => x.id)]) : track.fresh,
    });
  }

  const outboxRows = useMemo(() => outbox.map((o) => ({ key: o.key, count: o.photos.length, failed: o.failed })), [outbox]);
  const rows = useMemo(
    () => buildRows(messages, outboxRows, { me: me.id, readAtOpen: readAt ? readAt.id : CAUGHT_UP, dayOf: dayLookup(day), today }),
    [messages, outboxRows, me.id, readAt, today],
  );
  const hasDivider = useRef(false);
  hasDivider.current = rows.some((r) => r.type === 'divider');
  const onOpened = useCallback(() => {
    // Everything was already seen: what arrives from now on is a conversation, not something left for me.
    if (!hasDivider.current) setReadAt({ id: CAUGHT_UP });
  }, []);

  const flashRow = useCallback((id: string) => setFlash((f) => ({ id, n: (f?.n ?? 0) + 1 })), []);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  // Live arrivals. Each picture of the thread is greeted once: opening a photo or switching the sounds must not
  // count the same message again, so what else matters is read through a ref.
  const { arrived } = typing;
  const ambient = useRef({ visible, sound });
  ambient.current = { visible, sound };
  useEffect(() => {
    const { tail, late } = track;
    if (tail.some((x) => x.by === me.id)) list.current?.toBottom();
    const theirs = tail.filter((x) => x.by !== me.id && !isUnsent(x.d));
    if (theirs.length) {
      arrived();
      if (ambient.current.visible && list.current?.atBottom()) {
        ambient.current.sound.play('notify', { volume: 0.3 });
        haptics.light();
      } else {
        setBelow((n) => n + theirs.length);
      }
    }
    if (late.length) {
      arrived();
      const first = late[0]!;
      const timer = setTimeout(() => {
        if (!list.current?.onScreen(first)) setSurfaced(first);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [track, me.id, arrived]);
  // What came in at the bottom while a photo or another app covered it is in front of me now.
  useEffect(() => {
    if (visible && list.current?.atBottom()) setBelow(0);
  }, [visible]);
  useEffect(() => {
    if (!surfaced) return;
    const timer = setTimeout(() => setSurfaced(null), SURFACED_MS);
    return () => clearTimeout(timer);
  }, [surfaced]);

  // Being here is reading here: the inbox does not repeat what is on the screen.
  const { unreadByFeature, markAllRead } = useInbox();
  const unread = unreadByFeature[FEATURE] ?? 0;
  useEffect(() => {
    if (visible && settled && unread > 0) background('reading the inbox', markAllRead(FEATURE));
  }, [visible, settled, unread, markAllRead]);
  useEffect(() => {
    if (!visible) flushCursor();
  }, [visible]);
  useEffect(() => () => flushCursor(), []);

  // Jumps: a deep link, a quote, the "surfaced" pill.
  const jump = useCallback(async (to: Target) => {
    if (!store.get(to.id)) {
      setSwimming(to.m);
      const there = await store.reach(to.m, to.id);
      setSwimming(null);
      if (!there) {
        toast(t('thread.notFound'));
        list.current?.toBottom();
        return;
      }
    }
    setWanted(to.id);
  }, [store]);
  useEffect(() => {
    if (!wanted || !settled) return;
    if (!list.current?.show(wanted)) return;
    flashRow(wanted);
    setWanted(null);
  }, [wanted, rows, settled, flashRow]);
  const targetKey = target ? `${target.m}/${target.id}` : null;
  const onTargetRef = useRef(onTarget);
  onTargetRef.current = onTarget;
  useEffect(() => {
    if (!targetKey || !settled) return;
    const [m = '', id = ''] = targetKey.split('/');
    let gone = false;
    background('finding a message', jump({ m, id }).finally(() => {
      if (!gone) onTargetRef.current();
    }));
    return () => {
      gone = true;
    };
  }, [targetKey, settled, jump]);

  // Housekeeping on what is loaded: unsent stays unsent, and no mark outlives its message.
  const healed = useRef(new Set<string>());
  useEffect(() => {
    for (const msg of messages) {
      if (msg.by !== me.id || msg.pending || !needsHeal(msg.d) || healed.current.has(`${msg.id}.${msg.d.editedAt ?? 0}`)) continue;
      healed.current.add(`${msg.id}.${msg.d.editedAt ?? 0}`);
      healUnsent(msg);
    }
    scrubQuotes();
    const { replyTo } = composer().get();
    const honest = honestQuote(replyTo, replyTo ? store.get(replyTo.id)?.d : undefined);
    if (honest !== replyTo) composer().set({ replyTo: honest });
  }, [messages, me.id, store]);
  useEffect(() => {
    for (const mark of marks.list) {
      const msg = store.get(mark.id);
      if (msg && isUnsent(msg.d)) dropMark(mark.tag, mark.id);
    }
  }, [marks.list, messages, store]);

  // A refused message goes back in the box, if the box is free.
  useEffect(() => onSyncError(({ ops }) => {
    for (const op of ops) {
      if (op.op !== 'set' || !op.coll.startsWith(`${FEATURE}.messages.`) || !wasSentHere(op.id)) continue;
      const lost = op.data as unknown as Partial<ChatMessage> | undefined;
      const now = composer().get();
      if (!lost?.text || now.text.trim() || now.editing) continue;
      composer().set({ text: lost.text, replyTo: lost.replyTo ?? null, share: lost.share ?? null });
      toast(t('composer.returned'));
    }
  }), []);

  // Something handed over by another feature.
  const handed = useHandoff('compose');
  useEffect(() => {
    if (!handed || !draftReady) return;
    const { text, share } = handed.draft;
    if (composer().get().editing) composer().endEdit();
    if (text) composer().append(text);
    if (share) composer().set({ share });
    composer().flush();
    handed.done();
    box.current?.focus();
  }, [handed, draftReady]);
  useEffect(() => {
    if (!pickPhotos) return;
    box.current?.pickPhotos();
    onPicked();
  }, [pickPhotos, onPicked]);

  const onPhotoRef = useRef(onPhoto);
  onPhotoRef.current = onPhoto;
  const react = useCallback((msg: Msg, emoji: string) => {
    const now = db.get<ChatMessage>(COLL.messages(msg.m), msg.id)?.data ?? msg.d;
    background('reacting', setReaction(msg, toggle(now.rx, me.id, emoji)));
  }, [me.id]);
  const reply = useCallback((msg: Msg) => {
    if (composer().get().editing) composer().endEdit();
    composer().set({ replyTo: replyRef(msg) });
    box.current?.focus();
  }, []);
  const actions = useMemo<RowActions>(() => ({
    menu: (msg) => setMenuFor({ id: msg.id, open: true }), reply, react, jump: (to) => background('finding a message', jump(to)),
    photo: (msg, n) => onPhotoRef.current(msg, n), sound: (name, options) => ambient.current.sound.play(name, options), chime: () => ambient.current.sound.chime(),
  }), [reply, react, jump]);

  const act = async (action: Exclude<MenuAction, 'react'>, msg: Msg): Promise<void> => {
    if (action === 'reply') {
      reply(msg);
    } else if (action === 'copy') {
      await navigator.clipboard.writeText(msg.d.text ?? '');
      toast(t('copied'));
    } else if (action === 'star') {
      const on = toggleMark(msg, 'star');
      haptics.light();
      if (on) toast(t('star.toast'), msg.d.inEar ? {} : { duration: 6000, action: { label: t('star.keep'), onClick: () => setKeeping({ id: msg.id, open: true }) } });
    } else if (action === 'later') {
      if (toggleMark(msg, 'later')) toast(t('later.toast'));
    } else if (action === 'edit') {
      composer().beginEdit({ m: msg.m, id: msg.id }, msg.d.text ?? '');
      box.current?.focus();
    } else if (await confirmDialog({ title: t('unsend.title'), body: t('unsend.body'), confirmLabel: t('unsend.confirm'), danger: true })) {
      if (composer().get().editing?.id === msg.id) composer().endEdit();
      await unsend(msg);
    }
  };

  const name = partner?.name ?? 'Your partner';
  const seenId = partner ? showSeen(messages, me.id, myCursor.shareSeen, theirCursor) : null;
  const render = (row: Row): ReactElement | null => {
    if (row.type === 'day') return <DayRow dayKey={row.day} today={today} />;
    if (row.type === 'divider') return <LeftForYou />;
    if (row.type === 'outbox') {
      const item = outbox.find((o) => o.key === row.item.key);
      return item ? <OutboxRow item={item} /> : null;
    }
    if (row.type === 'system') return <SystemRow msg={row.msg} mine={row.mine} variant={row.variant} name={name} />;
    const { msg } = row;
    return (
      <MessageRow
        msg={msg} mine={row.mine} pos={row.pos} showAvatar={row.showAvatar} showTime={row.showTime} me={me} partner={partner} apart={apart}
        seen={seenId === msg.id} starred={marks.stars.has(msg.id)} flash={flash?.id === msg.id ? flash.n : 0} fresh={track.fresh.has(msg.id)}
        original={msg.d.replyTo ? store.get(msg.d.replyTo.id) : undefined}
      />
    );
  };

  const menuMsg = menuFor ? store.get(menuFor.id) ?? null : null;
  const keepMsg = keeping ? store.get(keeping.id) ?? null : null;
  const usable = (msg: Msg | null): boolean => msg !== null && !isUnsent(msg.d);

  const empty = settled && rows.length === 0;
  const top = !view.primed && rows.length === 0 ? <LoadingBubbles /> : (
    <>
      {view.loading || swimming ? (
        <div className="flex flex-col items-center gap-3 px-3 py-4" role="status">
          <p className="text-sm font-bold text-ink-2">{t('thread.swimming', { month: monthLabel(view.loading ?? swimming ?? '') })}</p>
          <Skeleton width="58%" height={40} className="self-start rounded-card" />
          <Skeleton width="46%" height={40} className="self-end rounded-card" />
        </div>
      ) : null}
      {view.blocked && !view.loading ? (
        <div className="flex flex-col items-center gap-1 px-6 py-4 text-center text-sm text-ink-2">
          <p>{t('thread.olderOffline')}</p>
          <Button variant="ghost" size="sm" onClick={() => background('loading older messages', store.loadOlder())}>{t('thread.retry')}</Button>
        </div>
      ) : null}
      {empty ? (
        <div className="my-auto flex flex-col items-center gap-2 pb-6">
          <Floating me={me} partner={partner} size={92} />
          <EmptyState title={emptyLine(dailySeed('us-chat.empty'))} />
        </div>
      ) : view.atBeginning && settled ? <Beginning me={me} partner={partner} createdAt={space.createdAt} /> : null}
    </>
  );

  return (
    <Screen
      className="us-chat" scroll={false} padded={false}
      title={<HeaderTitle partner={partner} online={here.shown} here={here.shown && here.inThread} typing={typing.theirs} apart={apart} />}
      actions={<HeaderActions paired={partner !== null} onEar={() => setEarOpen(true)} />}
      footer={(
        <>
          {partner ? <EarPrompt pin={myEar.pin} t={clock} /> : null}
          <Composer
            ref={box} me={me} partner={partner} empty={empty} onTyping={typing.mine} onEar={() => setEarOpen(true)}
            onSent={() => {
              sound.play('pop', { volume: 0.4 });
              haptics.tap();
              list.current?.toBottom();
            }}
          />
        </>
      )}
    >
      {away ? (
        <p role="status" className="flex shrink-0 items-center justify-center gap-2 bg-surface-2 px-4 pb-1.5 pt-3 text-center text-sm text-ink-2">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" /> {t('offline.banner')}
        </p>
      ) : null}
      {partner ? (
        <EarBanners
          me={me} partner={partner} mine={myEar} theirs={theirEar} visible={visible} onChange={() => setEarOpen(true)}
          onStarter={(text) => {
            composer().append(text);
            box.current?.focus();
          }}
          onHug={() => background('sending a hug', sendTap('hug'))}
        />
      ) : <div className="shrink-0 px-3 pt-4"><PartnerGate compact title="A thread for two" body={t('unpaired.note')} /></div>}
      <RowActionsContext.Provider value={actions}>
        <MessageList
          ref={list} rows={rows} render={render} top={top} settled={settled} active={visible} below={below} surfaced={surfaced}
          bottom={typing.theirs && partner ? <TypingRow partner={partner} /> : null}
          onOpened={onOpened} onSeen={advance} onAtBottom={() => setBelow(0)}
          onNearTop={() => {
            const now = store.getView();
            if (!now.atBeginning && !now.loading && !now.blocked) background('loading older messages', store.loadOlder());
          }}
          onSurfaced={(id) => {
            setSurfaced(null);
            setWanted(id);
          }}
          pulse={view}
        />
      </RowActionsContext.Provider>
      <MessageMenu
        open={menuFor?.open === true && usable(menuMsg)} msg={menuMsg} me={me.id}
        starred={menuMsg ? marks.stars.has(menuMsg.id) : false} later={menuMsg ? marks.laters.has(menuMsg.id) : false}
        onClose={() => setMenuFor((was) => was && { ...was, open: false })} onReact={react} onAction={(action, msg) => background(`message action "${action}"`, act(action, msg))}
      />
      <KeepSheet open={keeping?.open === true && usable(keepMsg)} msg={keepMsg} onClose={() => setKeeping((was) => was && { ...was, open: false })} />
      <EarSheet open={earOpen} pin={myEar.active && myEar.pin ? myEar.pin : null} onClose={() => setEarOpen(false)} />
    </Screen>
  );
}
