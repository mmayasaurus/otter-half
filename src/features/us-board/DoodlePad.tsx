// Drawing on a doodle that hangs on the board, alone or together (spec 3.6, 4.8).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { MoreVertical } from 'lucide-react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { day } from '@/core/services';
import { Avatar, Button, IconButton, OtterAvatar, Screen, Sheet, TextField, toast } from '@/core/ui';
import { WaveButton, hasMoment, moment } from '@/kits/us-common-kit';
import { Banner, useOffline } from './BoardFrame';
import { newDoodle, requestReveal } from './boardUi';
import { useBoard, useSettleInbox } from './context';
import { COPY } from './content/copy';
import { useSyncedInk } from './inkStore';
import { itemRef } from './items';
import { CAPTION_MAX, isOnBoard } from './layout';
import { useLive } from './live';
import { PadSheet, PadTools, usePad, type PadHandle } from './Pad';
import { bothDrewToday } from './strokes';
import type { ItemOf } from './types';

const STAMP_EVERY = 15_000;
const CHEERED = 'us-board.cheered';
/** Leaving is settled a beat after unmount, so a remount in the same breath is not a goodbye. */
const leaving = new Map<string, ReturnType<typeof setTimeout>>();

function firstCheerToday(today: string): boolean {
  try {
    if (localStorage.getItem(CHEERED) === today) return false;
    localStorage.setItem(CHEERED, today);
  } catch {
    /* no device storage: cheer again rather than not at all */
  }
  return true;
}

export function DoodlePad({ item }: { item: ItemOf<'doodle'> }): ReactElement {
  const nav = useNav();
  const { me, partner, partnerName, partnerAt, today, see, store } = useBoard();
  const still = useReducedMotion();
  const offline = useOffline();
  const id = item.id;
  const ink = useSyncedInk(id);
  const together = !!partner && partnerAt === `doodle:${id}`;
  const link = useLive(id, together);
  const sheet = useRef<PadHandle>(null);
  const [options, setOptions] = useState(false);
  const [caption, setCaption] = useState(item.caption ?? '');
  const [paws, setPaws] = useState(false);
  const here = isOnBoard(item);

  /** `since`: my ink from then on has not been told to anyone. */
  const visit = useRef({ drew: 0, stampedAt: 0, since: now(), over: false });
  const onCommit = useCallback(() => {
    const v = visit.current;
    v.drew++;
    if (performance.now() - v.stampedAt > STAMP_EVERY || v.stampedAt === 0) {
      v.stampedAt = performance.now();
      store.stampInk(id);
    }
  }, [id, store]);
  const pad = usePad(ink, link, onCommit);

  useSettleInbox(false, id);
  useEffect(() => see(id), [id, item.freshAt, see]);

  // ── leaving ────────────────────────────────────────────────────────────────────────────────────────────
  const latest = useRef({ ink, pad, item });
  latest.current = { ink, pad, item };
  /** What I have left on the page so far becomes a pin, or an "added to a doodle" line. */
  const announce = useCallback(() => {
    const v = visit.current;
    const { pad: p, item: it } = latest.current;
    const left = p.strokes.some((s) => s.by === me.id && s.pen !== 'eraser' && s.at >= v.since);
    if (v.drew > 0) store.stampInk(id);
    v.drew = 0;
    if (!isOnBoard(it) || p.strokes.length === 0) return;
    if (newDoodle.get() === id) {
      if (!newDoodle.told(id)) store.finishDoodle(id);
      newDoodle.setTold(id);
    } else if (left) store.tellInk(id);
    v.since = now();
  }, [id, me.id, store]);
  const finish = useCallback(() => {
    const v = visit.current;
    if (v.over) return;
    const { ink: s, pad: p } = latest.current;
    if (s.loading) return;
    v.over = true;
    if (newDoodle.get() === id && p.strokes.length === 0) {
      newDoodle.set(null);
      return store.dropDoodle(id, s.rows.map((r) => r.id));
    }
    const hidden = s.rows.filter((r) => r.h && r.by === me.id).map((r) => r.id);
    if (hidden.length > 0) s.drop(hidden);
    announce();
    if (newDoodle.get() === id) newDoodle.set(null);
  }, [id, me.id, store, announce]);
  // A phone that goes into a pocket may never come back to "Done".
  useEffect(() => {
    const onHide = (): void => {
      if (document.visibilityState === 'hidden' && !visit.current.over && !latest.current.ink.loading) announce();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [announce]);
  useEffect(() => {
    clearTimeout(leaving.get(id));
    leaving.delete(id);
    return () => void leaving.set(id, setTimeout(() => {
      leaving.delete(id);
      finish();
    }, 60));
  }, [id, finish]);
  const done = (): void => {
    const pinned = newDoodle.get() === id;
    if (pad.strokes.length > 0 && here) requestReveal({ id, how: pinned ? 'drop' : 'show' });
    if (pinned && pad.strokes.length > 0) {
      sfx.play('place');
      haptics.light();
    }
    finish();
    nav.back();
  };
  const fresh = (): void => {
    finish();
    const next = store.createDoodle();
    if (!next) return;
    newDoodle.set(next);
    nav.go(`/doodle/${next}/draw`, { replace: true });
  };

  // ── together ───────────────────────────────────────────────────────────────────────────────────────────
  const joined = useRef(together);
  useEffect(() => {
    if (together && !joined.current) sfx.play('pop');
    joined.current = together;
  }, [together]);
  const both = !ink.loading && bothDrewToday(ink.rows, me.id, partner?.id, today, day.key);
  const was = useRef<boolean | null>(null);
  useEffect(() => {
    if (ink.loading) return;
    const turned = both && was.current === false;
    was.current = both;
    if (!both) return;
    if (!hasMoment('board.drew-together', today)) moment('board.drew-together', { key: today, about: itemRef(latest.current.item) });
    if (!turned || !firstCheerToday(today)) return;
    celebrate('pearls', { sound: false });
    sfx.play('pearl');
    haptics.success();
    toast(COPY.drewTogether, { tone: 'good', icon: '🦪', key: 'us-board.together' });
    setPaws(true);
  }, [both, ink.loading, today]);
  useEffect(() => {
    if (!paws) return;
    const timer = setTimeout(() => setPaws(false), 1600);
    return () => clearTimeout(timer);
  }, [paws]);

  const saveCaption = (): void => {
    setOptions(false);
    if (caption.trim() !== (item.caption ?? '')) store.setCaption(id, caption);
  };
  const unpin = (): void => {
    const mine = newDoodle.get() === id;
    if (!mine || pad.strokes.length > 0) {
      if (mine) newDoodle.set(null);
      Object.assign(visit.current, { drew: 0, since: Infinity }); // nothing to tell about a page that is going away
      store.unpin(item);
    }
    setOptions(false);
    nav.back();
  };

  return (
    <Screen
      title="Doodle" subtitle={together ? `${partner.name} is drawing with you` : undefined} back={done} backLabel="Done drawing" scroll={false} padded={false}
      actions={
        <>
          {together && <span className="usb-arrive mr-0.5 inline-flex" data-still={still || undefined}><Avatar member={partner} size={30} presence="online" decorative /></span>}
          <Button size="sm" onClick={done}>Done</Button>
          <IconButton label="Doodle options" icon={<MoreVertical />} onClick={() => { setCaption(item.caption ?? ''); setOptions(true); }} />
        </>
      }
      footer={<PadTools pad={pad} onFresh={fresh} />}
    >
      {offline && <Banner>{COPY.offlineInk}</Banner>}
      {!here && (
        <Banner action={<Button size="sm" variant="secondary" onClick={() => store.pinBack(item)}>Pin it back</Button>}>{COPY.padGone}</Banner>
      )}
      <PadSheet pad={pad} partner={partner} handle={sheet} hint={partner ? COPY.padHint(partnerName) : COPY.padHintSolo} label={item.caption ? `Doodle: ${item.caption}` : 'Doodle page. Draw with a finger.'} />
      {paws && partner && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-[5] flex -translate-x-1/2 items-end rounded-pill bg-surface px-4 pt-2 shadow-pop" data-still={still || undefined} role="img" aria-label={COPY.drewTogether}>
          <span className="usb-paw-l block"><OtterAvatar look={me.otter} size={58} mood="happy" /></span>
          <span className="usb-paw-r block -scale-x-100"><OtterAvatar look={partner.otter} size={58} mood="happy" /></span>
        </div>
      )}

      <Sheet open={options} onClose={() => setOptions(false)} title="This doodle">
        <div className="flex flex-col gap-4 pb-2">
          <div className="flex items-end gap-2">
            <div className="flex-1"><TextField label="Caption" placeholder="What is it?" value={caption} onChange={setCaption} onSubmit={saveCaption} maxLength={CAPTION_MAX} showCount={caption.length > 40} /></div>
            <Button onClick={saveCaption}>Save</Button>
          </div>
          <div className="flex flex-col gap-2.5">
            {partner && !together && <WaveButton about={itemRef(item)} label={`Wave ${partner.name} over`} />}
            <Button variant="secondary" disabled={pad.strokes.length === 0} onClick={() => { setOptions(false); setTimeout(() => void sheet.current?.clear(), 250); }}>Clear the page</Button>
            {here && (
              <Button variant="ghost" onClick={unpin}>Unpin this doodle</Button>
            )}
          </div>
        </div>
      </Sheet>
    </Screen>
  );
}
