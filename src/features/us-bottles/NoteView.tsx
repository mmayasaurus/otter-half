// /note/:id — one bottle, by who is looking and what state it is in.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { now } from '@/core/sdk';
import { notify } from '@/core/services';
import { useNav } from '@/core/nav';
import { useReducedMotion } from '@/core/fx';
import { Button, EmptyState, Menu, Screen, Skeleton, confirmDialog, formatDay, toast } from '@/core/ui';
import { OpenEnvelopeSheet, describeRule, sealErrorMessage } from '@/kits/us-seal-kit';
import { BottleArt, bobStyle } from './Bottle';
import { NOT_YET_LINES } from './copy';
import { ReaderLetter, WriterLetter, useLetterMenu } from './LetterView';
import { pickLine } from './logic';
import { NOTES, metaOf, routes, type Bottle } from './model';
import { dayWord } from './Paper';
import { noticeKey, onOpened, quietly, takeBack } from './store';
import { useBottle, useDates, useNotesLoading, useRemoved, useSeenNotices, useTick, type Us } from './useNotes';

/** The kit's line for this bottle, from my side. */
export function ruleLine(e: Bottle, us: Us): string {
  if (e.state === 'opened' && e.openedAt !== undefined) return `Opened ${dayWord(e.openedAt)}`;
  return describeRule(e.rule, {
    now: now(), today: us.today, side: e.mine ? 'author' : 'reader', openable: e.state === 'openable' || e.state === 'opened',
    authorName: e.mine ? us.me.name : us.Name, readerName: e.mine ? us.Name : us.me.name,
  });
}

/** Seal-kit sheet plus our letter. Also used by the bay. */
export function OpenBottle({ id, open, us, onClose }: { id: string | undefined; open: boolean; us: Us; onClose(): void }): ReactElement {
  const e = useBottle(id);
  return (
    <OpenEnvelopeSheet collection={NOTES} envelope={e} look="bottle" open={open} onClose={onClose}
      onOpened={({ told }) => { if (e) quietly(onOpened(e, told)); }}
      renderBody={() => (e ? <ReaderLetter e={e} us={us} inSheet onDone={onClose} /> : null)} />
  );
}

export function NoteView({ id, us }: { id: string; us: Us }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const e = useBottle(id);
  const loading = useNotesLoading();
  const removed = useRemoved();
  const dates = useDates();
  const [opening, setOpening] = useState(false);
  const busy = useRef(false);
  useTick();
  const ids = useMemo(() => (e && !e.mine ? [id] : []), [id, e]);
  useSeenNotices(ids);
  const toldMe = e?.mine === true && e.state === 'opened';
  useEffect(() => {
    if (toldMe) quietly(notify.clear(noticeKey.opened(id)));
  }, [toldMe, id]);
  const capsule = e ? metaOf(e).cap : undefined;
  useEffect(() => {
    if (capsule) nav.go(routes.capsule(capsule), { replace: true });
  }, [capsule, nav]);
  const menu = useLetterMenu(e, () => nav.go(routes.bay, { replace: true }));

  if (loading && !e) return <Screen title="Bottle Notes"><Skeleton variant="card" height={320} /></Screen>;
  if (!e || capsule || (!e.mine && removed.has(id))) {
    return (
      <Screen title="Bottle Notes">
        <EmptyState icon="🌊" title="This bottle has drifted off" action={<Button onClick={() => nav.go(routes.bay, { replace: true })}>Back to the bay</Button>} />
      </Screen>
    );
  }

  const takeItBack = async (): Promise<void> => {
    const sure = await confirmDialog({
      title: 'Take this bottle back?', body: `It leaves ${us.name}'s bay and comes back to your drafts.`, confirmLabel: 'Take it back', cancelLabel: 'Leave it', danger: true,
    });
    if (!sure || busy.current) return;
    busy.current = true;
    try {
      const { draftId, afterOpen } = await takeBack(e, { myTz: us.myTz, keyDates: dates });
      toast(afterOpen ? `${us.Name} had just opened it. It's removed for you both and saved in your drafts.` : 'Back in your drafts.', {
        action: { label: 'Open the draft', onClick: () => nav.go(routes.draft(draftId)) },
      });
      nav.go(routes.sent, { replace: true });
    } catch (err) {
      toast(sealErrorMessage(err), { tone: 'warn' });
    } finally {
      busy.current = false;
    }
  };

  const line = ruleLine(e, us);
  if (e.mine) {
    return (
      <Screen title={e.label} subtitle={`For ${us.name}`} actions={<Menu label="More for this letter" items={menu} />}>
        <WriterLetter e={e} us={us} line={line} onTakeBack={e.state === 'opened' ? undefined : () => void takeItBack()} />
      </Screen>
    );
  }
  // While the ceremony runs in the sheet the page underneath stays as it was.
  if (e.state === 'opened' && !opening) {
    return (
      <Screen title={e.label} subtitle={`From ${us.name} · opened ${dayWord(e.openedAt ?? now())}`} actions={<Menu label="More for this letter" items={menu} />}>
        <ReaderLetter e={e} us={us} onDone={() => nav.back()} />
      </Screen>
    );
  }
  const openable = e.state !== 'sealed';
  return (
    <Screen title={e.label} subtitle={`From ${us.name}`}
      footer={openable ? <Button block size="lg" onClick={() => setOpening(true)}>Open</Button> : undefined}>
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-center" data-still={still ? '' : undefined}>
        <span className="ub-float__bob" style={bobStyle(e.id)}><BottleArt id={e.id} size={168} sticker={metaOf(e).st} glow={openable && e.rule.type !== 'reader-choice'} /></span>
        <h2 className="font-display text-2xl text-balance">{e.label}</h2>
        {line.toLowerCase() !== e.label.toLowerCase() && <p className="font-bold text-ink-2">{line}</p>}
        {!openable && <p className="text-ink-2">{pickLine(e.id, 'not-yet', NOT_YET_LINES)}</p>}
        <p className="text-sm text-ink-3">Set adrift {formatDay(e.createdAt)}</p>
      </div>
      <OpenBottle id={id} open={opening} us={us} onClose={() => setOpening(false)} />
    </Screen>
  );
}
